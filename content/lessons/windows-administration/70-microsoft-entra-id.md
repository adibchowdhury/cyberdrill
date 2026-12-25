# Module 70: Microsoft Entra ID

**Microsoft Entra ID** (formerly Azure Active Directory) is Microsoft's cloud identity service. It signs staff in to Microsoft 365, Azure and thousands of other cloud apps. It is not "Active Directory in the cloud": there are no domain controllers, no organizational units and no Group Policy. It works over the web with sign-in tokens, and it is organised around **tenants**, users, groups, roles and apps. In this module you will create users and groups, hand out admin roles safely, give the right people access to a cloud app, let staff reset their own passwords, read the sign-in logs when something goes wrong, and keep a way back in when everything else fails.

The module follows a company called Contoso, a name Microsoft uses for examples, whose domain is `example.com` here. Jamie Lee has just joined its Finance team and needs to sign in, reach an expense app and, one Monday, reset a forgotten password. Each lesson solves one part of that, and by the end you will have set up the identities, the access and the safety net around them.

## Lesson 1: Users and groups

On Jamie's first morning, Contoso's IT team has to give Jamie one sign-in name that works for email, files and the expense app, and the right access to each of them, without opening twenty separate accounts. In a cloud environment that is the job of the identity service: it holds who everyone is, and every other service asks it. In this lesson you will learn what a tenant is, what kinds of users and groups it holds, how group membership is assigned, and why access is given to groups and not to people. You will also create a user and a group.

### The tenant: where identities live

Your organisation's Entra ID instance is called a **tenant**. It is a dedicated, private directory that holds every identity able to sign in to your cloud services: staff, guests, groups, the registered apps and the settings that govern them. When Contoso signs up for Microsoft 365 or Azure, the tenant is created automatically, and it starts with a default domain such as `contoso.onmicrosoft.com`. Because nobody wants staff typing that, you add your own domain name, `example.com` in this story, and prove you own it by adding a record in your public DNS. A domain you have proved you own is a **verified domain**.

This is the first difference from the on-premises Active Directory you may know. There is no forest or domain to build and no server to install. You also cannot create OUs. Entra ID is a flat directory, and you organise it with groups and, for delegated management, with administrative units, which a later lesson covers.

### Users: members and guests

A **user** is an account with a sign-in name called the **user principal name (UPN)**, which looks like an email address, such as `jlee@example.com`. The part after the `@` must be a verified domain of the tenant or the default `onmicrosoft.com` one. Beyond the name, a user has properties such as department, job title and manager. These are not decoration: group rules, reports and apps can read them.

Users come in two main kinds. A **member** is one of your own staff. A **guest** is a person from another organisation, such as a contractor or a supplier, whom you invite with their own email address so they can reach something of yours without you creating a full account. Guests get fewer rights in the directory by default, for example they cannot browse the list of all users the way a member can. Treat guests as visitors with a badge: useful, but someone has to be responsible for checking later whether they still need it.

### Groups: access for many people at once

A **group** is a collection of users, and sometimes of other groups or devices, so that you can give access to all of them in one step. Two types matter here. A **Security group** is used to control access to resources: you grant the group access to an app or a file share, and every member inherits it. A **Microsoft 365 group** does the same job and also gives its members a shared mailbox, calendar, files site and optionally a Teams space, so it suits a project team more than a pure access list.

How people get into a group is the second choice. With **assigned** membership an administrator adds and removes people by hand. With **dynamic** membership you write a rule, for example `user.department -eq "Finance"`, and Entra ID adds and removes people automatically as their properties change. When HR moves Jamie from Finance to Marketing and updates the department field, a dynamic Finance group drops Jamie and a dynamic Marketing group adds Jamie, with no ticket. Dynamic groups need an Entra ID P1 licence, the paid tier above the free one.

### Why access goes to groups

Suppose Contoso gives the expense app to Jamie as an individual, and does the same for four apps, two shared mailboxes and three file shares. Nobody can later answer the question "what can Jamie reach, and why?", and when Jamie changes departments there are ten things to remove by hand and ten to add. If every one of those was given to a group instead, the whole question becomes "which groups is Jamie in?" and the change is one membership edit. This is the single most useful habit in identity administration: attach permissions to groups, attach people to groups, and almost never attach permissions to a person.

### Licences

Entra ID itself comes in tiers: Free, P1 and P2, and the features discussed in this module note which one they need. Separately, many services need a **licence** assigned to the user. A user without a Microsoft 365 licence can sign in to the tenant, but has no mailbox in Exchange Online, so a new starter with no licence is a classic reason for "my email does not exist". Licences can be assigned to a group, which brings you back to the same habit: put Jamie in the group and the licence follows.

### In practice

You create Jamie's account and the Finance group. In the Entra admin center, go to **Identity**, then **Users**, then **New user**. The same work can be scripted with Microsoft Graph PowerShell, the supported module for this directory:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All","Group.ReadWrite.All"
$pw = @{ Password = "Use-A-Long-Temporary-Passphrase-1!"; ForceChangePasswordNextSignIn = $true }
New-MgUser -DisplayName "Jamie Lee" -UserPrincipalName "jlee@example.com" `
    -MailNickname "jlee" -AccountEnabled -PasswordProfile $pw -Department "Finance"
New-MgGroup -DisplayName "Finance" -MailNickname "finance" -MailEnabled:$false -SecurityEnabled
```

`Connect-MgGraph -Scopes` signs you in and asks for only the permissions this task needs. `New-MgUser` creates the account, and `ForceChangePasswordNextSignIn` means the temporary password works once. `New-MgGroup` with `-SecurityEnabled` and `-MailEnabled:$false` creates a plain security group. Now add Jamie to it:

```powershell
$u = Get-MgUser -UserId "jlee@example.com"
$g = Get-MgGroup -Filter "displayName eq 'Finance'"
New-MgGroupMember -GroupId $g.Id -DirectoryObjectId $u.Id
```

The first two lines look up the user and group and keep their object IDs, the unique identifiers the next command needs. Check by opening the group in the admin center and listing its members.

### Common mistakes

- Assigning app access to individual users, which no one can audit later.
- Giving every new account a permanent password that never has to change.
- Forgetting to assign a licence, then wondering why a mailbox does not exist.
- Inviting guests without anyone owning the review of who still needs access.

### Key ideas

- A tenant is your organisation's own cloud directory, with verified domains and no OUs.
- Users are members or guests, and sign in with a UPN.
- Security groups control access, and Microsoft 365 groups add collaboration features.
- Membership is assigned by hand or dynamic by rule, and dynamic groups need P1.
- Give access to groups, not individuals, and licences work the same way.

### Key terms

- **Tenant**: your organisation's dedicated Entra ID directory.
- **Verified domain**: a domain name you have proved you own and can use in UPNs.
- **UPN**: the user principal name, the sign-in name that looks like an email address.
- **Guest user**: a person from another organisation invited into your tenant.
- **Security group**: a group used to grant access to resources.
- **Dynamic group**: a group whose members are added by a rule on user properties.
- **Licence**: the right to use a service, assigned to a user or group.

## Lesson 2: Admin roles

Jamie's account exists. Someone at Contoso has to be allowed to create the next one, and someone has to be allowed to reset passwords, and someone has to be able to change security settings for the whole tenant. If the answer to all three is "the same powerful administrator account", then the day that account's password is stolen, the attacker owns everything. In Entra ID, admin power comes from **roles**, and the safe design is to give each person only the roles their job needs. In this lesson you will learn what a role is, which built-in roles matter, how to keep administrative accounts safe, and how Privileged Identity Management shortens how long power lasts.

### What a role is

A role is a named set of permissions. Assigning someone the Password Administrator role lets them reset passwords for non-administrators and does nothing else. Entra ID has dozens of built-in roles, each for a narrow job: **User Administrator** can create and manage users and groups, **Helpdesk Administrator** can reset passwords for a limited set of users, **Security Reader** can view security information but change nothing, and so on. At the top sits **Global Administrator**, which can do everything in the tenant, including giving itself or anyone else any other role.

The more permissions an account holds, the more damage someone can do with it, whether by mistake or after stealing the password. That is why one principle governs this whole area.

### Least privilege

**Least privilege** means giving each person the smallest role that lets them do their job, and nothing more. A help desk technician whose work is resetting passwords needs Password Administrator or Helpdesk Administrator, not Global Administrator. The role they do not have cannot be misused with their account.

Microsoft's guidance is to keep Global Administrators few, specifically fewer than five people, while having more than one so a single absence does not lock you out. A tenant with twenty Global Administrators has twenty accounts that each lead to total control, and each needs to be protected like the keys to the building.

### Separate accounts for administration

An administrator's daily account reads email, opens attachments and browses the web, which is exactly where accounts get phished. If that same account also holds administrative power, one successful phishing email hands the attacker the tenant. The standard answer is a separate **admin account** for each administrator, with no mailbox and not used for browsing, signed in only when doing administration. Jamie-the-colleague and the administrator who also needs power over the tenant should be two different accounts. Admin accounts must also require multifactor authentication, which is now required by Microsoft for the admin portals anyway.

### An example of the difference

Picture two Contoso administrators. Sam has been made Global Administrator permanently, uses one account for email and administration, and signs in to the portal from whatever laptop is nearby. Alex has an ordinary account for daily work, a separate admin account that is eligible for User Administrator through PIM, and activates the role for an hour when creating accounts. If an attacker steals each person's password through a phishing email, Sam's loss is the whole tenant. Alex's stolen daily account has no administrative power, and the stolen admin account holds nothing until someone activates it and passes multifactor authentication. Both situations are the same size of company with the same tools. The only difference is design, and that is what you are being asked to do.

### Making power temporary with PIM

Even a well-chosen role is dangerous if it is held permanently when it is needed for ten minutes a week. **Privileged Identity Management (PIM)**, part of Entra ID P2, changes a permanent assignment into an **eligible** one. The administrator holds no power by default. When they need it, they **activate** the role for a limited period, say two hours, proving who they are again with multifactor authentication and perhaps giving a reason or waiting for approval. When time is up the role disappears. A stolen password for an eligible administrator is far less valuable, because it carries no power until someone activates it.

### Emergency access, briefly

All of this can go wrong in one way: you design it so well that you lock yourself out. A conditional policy mistake, or an outage of the multifactor service, could leave no administrator able to sign in. For that reason every tenant keeps emergency access accounts, often called break-glass accounts. The last lesson in this module covers them in full. For now, remember the rule that the tighter you make everyday administration, the more important it is that this one carefully guarded exception exists and is tested, because a locked-out tenant has no easy repair without it.

### In practice

You want the help desk to reset passwords, and nothing more. In the admin center open **Roles & admins**, pick **Password Administrator**, choose **Add assignments** and select the help desk group. Assign the role to a group so that new technicians receive it when they join. Because a role can be misused, also review who holds the most powerful one. This command lists the members of Global Administrator:

```powershell
$role = Get-MgDirectoryRole -Filter "displayName eq 'Global Administrator'"
Get-MgDirectoryRoleMember -DirectoryRoleId $role.Id |
    ForEach-Object { $_.AdditionalProperties.userPrincipalName }
```

The first line finds the role, the second lists its members and prints each sign-in name. Note that a role must have been activated in the directory before this lookup finds it, which is true of Global Administrator in every tenant. Run the review each quarter. Anyone on the list who does not need the role should lose it, and any name you do not recognise should be investigated at once. Role changes are written to the audit log, so you can also see who gave the role and when.

### Common mistakes

- Making the whole IT team Global Administrators because it is quicker.
- Using one shared admin account that no one can be held accountable for.
- Forgetting to protect admin accounts with multifactor authentication.
- Creating no emergency account, then losing access when multifactor authentication fails.

### Key ideas

- A role is a named set of permissions, and Global Administrator is the most powerful.
- Least privilege means the smallest role for the job, and Microsoft advises fewer than five Global Administrators.
- Administrators use separate admin accounts, protected by multifactor authentication.
- PIM makes roles eligible and temporary, which needs Entra ID P2.
- Review role holders regularly, and keep emergency access accounts.

### Key terms

- **Role**: a named set of permissions that can be assigned.
- **Global Administrator**: the role with full control of the tenant.
- **Least privilege**: giving only the permissions the job needs.
- **Admin account**: a separate account used only for administration.
- **PIM**: Privileged Identity Management, which makes roles eligible and time-limited.
- **Eligible assignment**: a role the person can activate when needed but does not hold constantly.

## Lesson 3: Enterprise applications

Jamie now has an account, and needs the company's expense app, a cloud service run by another vendor. The old way was a separate username and password inside that app, created by someone in IT, and removed (or forgotten) when Jamie leaves. The better way is for the app to trust Entra ID to say who Jamie is, so one sign-in covers everything and one change in the tenant removes access everywhere. In this lesson you will learn how an app is connected to the tenant, how access to it is controlled, how apps ask for permissions, and how Conditional Access adds conditions on top.

### Single sign-on and how an app trusts the tenant

When an app trusts Entra ID for sign-in, the flow works like this. Jamie opens the expense app. The app does not ask for a password. It redirects Jamie's browser to Entra ID, which checks the password and any multifactor prompt, then sends the browser back to the app with a signed **token**: a small digital statement saying "this is jlee@example.com, signed in just now". The app checks the signature and lets Jamie in. The app never sees the password. This is **single sign-on (SSO)**, and the two common protocols behind it are **SAML** and **OpenID Connect**.

Many apps are already prepared for this in the **Entra application gallery**, a catalogue of thousands of pre-built integrations. You choose the app, follow its setup steps for SSO, and the integration is created in your tenant as an **enterprise application**. The expense vendor's side needs a matching configuration, which its documentation explains.

### Two objects: service principal and app registration

Behind an enterprise application is a **service principal**, which is the app's identity inside your tenant: the thing you assign users to and give permissions. Developers who build their own app create an **app registration**, which is the app's definition, kept in one tenant. Each tenant that uses the app gets its own service principal. For a gallery app you rarely touch the registration, because the vendor owns it, and you work with the enterprise application in your tenant. The distinction matters when something goes wrong: a sign-in problem for Jamie is investigated on the enterprise application, and a code change in an app your own developers wrote is made on its registration.

### What happens when someone leaves

The payoff of connecting apps to the tenant shows on the day an employee leaves. Without it, IT must remember every app the person ever used and remove each account by hand, and any it forgets stays open. With it, disabling or deleting the Entra ID account stops new sign-ins to every connected app at once, and removing the person from the Finance group removes the expense app alone. Existing tokens may stay valid for a short time until they expire, which is why high-risk departures are also followed by revoking the person's sessions. Plan for this when choosing which apps to connect: the ones that stay outside the tenant are the ones you must remember to clean up manually.

### Controlling who can reach the app

A new enterprise application does not automatically mean only the right people can use it. The setting **User assignment required** decides. With it turned on, only users and groups you assign to the app can sign in, and anyone else is refused. With it off, any user in the tenant who knows the link can reach the app. For an app meant for one department, turn it on and assign a **group**: assign the `Finance` group from the first lesson, and any person added to that group gets the app the moment they join, with no further ticket. Assigning a group to an app needs Entra ID P1 or P2, and the assignment does not reach members of nested groups, so assign the group that holds the users directly.

### Consent: what the app is allowed to read

Apps often ask for **permissions** on first use, such as "read your profile" or "read all your mail". Asking and agreeing is **consent**. The risk is real: a malicious app that tricks a user into consenting to "read all mail" does not need to steal a password at all. Administrators can restrict who may give **user consent**, and require admin approval for anything beyond basic permissions. Whenever you approve a request, read the permissions as if you were granting them to a stranger, because on behalf of the whole company you may be doing exactly that.

### Adding conditions with Conditional Access

Sign-in is not all or nothing. **Conditional Access** policies, available with Entra ID P1, let you say "when this user tries to open this app under these conditions, require this". For example: when anyone opens the expense app from outside the office network, require multifactor authentication; when anyone opens a payroll app, require a company-managed device. The policy is evaluated at every sign-in, which is why the sign-in logs in a later lesson show a Conditional Access result. Policies can be set to report-only first, which records what would have happened without blocking anyone, and that is the safe way to test a new one before it can lock people out.

### In practice

You connect the expense app for Finance. In the admin center go to **Enterprise applications**, then **New application**, choose the app from the gallery, and follow the SSO setup. Open **Users and groups** and assign the `Finance` group. Then open **Properties** and set **Assignment required** to **Yes**. To audit what is in the tenant, list the registered apps and whether each demands assignment:

```powershell
Get-MgServicePrincipal -All |
    Where-Object { $_.Tags -contains "WindowsAzureActiveDirectoryIntegratedApp" } |
    Select-Object DisplayName, AppRoleAssignmentRequired
```

`Get-MgServicePrincipal -All` fetches every service principal, the filter keeps those tagged as integrated enterprise apps, and the last line shows each name with the assignment setting. Any business app that shows `False` is open to the whole tenant, and is worth a second look. Finally test it: sign in to the app as a Finance user, which should work, then as someone outside the group, which should be refused.

### Common mistakes

- Leaving assignment off, so the whole company can open an app meant for one department.
- Approving permission requests without reading them.
- Never reviewing old apps, leaving unused ones with access to company data.
- Testing only with an administrator account, which can hide access problems.

### Key ideas

- With SSO the app trusts Entra ID, which sends a signed token, and the app never sees the password.
- The gallery gives pre-built integrations, and each one becomes an enterprise application backed by a service principal.
- Turn on user assignment required and assign groups to limit access.
- Consent lets an app read data, so restrict it and read every request.
- Conditional Access adds conditions such as multifactor authentication per app.

### Key terms

- **Enterprise application**: a cloud app connected to your tenant for sign-in.
- **Single sign-on**: signing in once and being trusted by many apps.
- **Service principal**: an app's identity inside your tenant.
- **App registration**: the definition of an app, used by developers.
- **User assignment**: the list of users and groups allowed to use an app.
- **Consent**: agreeing to let an app use certain permissions.
- **Conditional Access**: policies that require conditions at sign-in.

## Lesson 4: Self-service password reset

On Monday Jamie comes back from a holiday and cannot remember the password. Resetting passwords is one of the most common help desk tickets, and it is wasteful on both sides: Jamie waits for a technician, and the technician spends the time proving Jamie is Jamie. **Self-service password reset (SSPR)** lets users do it themselves, anywhere, at any hour, once they have proved who they are some other way. In this lesson you will learn how that proof works, what you decide as an administrator, why hybrid setups need writeback, and how to roll it out so it actually works on the Monday it is needed.

### How a user proves who they are without the password

A password reset is dangerous if it is easy: anyone who can reset a password owns the account. SSPR therefore asks for other evidence, called **authentication methods**. The Microsoft Authenticator app on the user's phone can send a notification or a code, and a hardware or software OATH token can supply a code. A phone number can receive a text message or a call. An email address can receive a code. (A security key or passkey is a sign-in method, not a way to reset a password through SSPR.) The user must have **registered** these ahead of time, which links them to the account. At reset time, Entra ID asks for one or two of them, and only then lets the user choose a new password.

The key consequence is that SSPR only works for people who set it up before they needed it. Jamie has to register while able to sign in. A Jamie who forgot the password and never registered a method cannot self-serve and still needs the help desk.

### What you decide as the administrator

SSPR for cloud users needs a Microsoft Entra ID P1 licence or higher. You make three decisions. First, **who**: all users, or only a selected group. Start with a pilot group, such as the IT department, then widen. Second, **how many methods** must be satisfied: one or two. Requiring two is the safer choice, because a single stolen phone or hijacked mailbox is then not enough. Third, **which methods** are allowed. Not all methods are equal: text messages can be intercepted by criminals who convince a phone company to move a number, and email accounts can be compromised, so the Authenticator app is stronger than either. Authenticator and the OATH tokens count as a single method for this purpose, so a policy that needs two methods cannot be met with an Authenticator notification plus an OATH code.

Administrator accounts are treated more strictly. By default they can use SSPR but under a fixed two-method policy that you cannot weaken, and you should always test SSPR as a user who holds no admin role.

### One registration for two jobs

Users register for SSPR and for multifactor authentication, which asks for a second proof at sign-in. Entra ID combines the two into one **combined registration** experience, so users register once and the same methods serve both jobs. This reduces the number of things Jamie has to remember, and fewer steps means more people finish. It also changes how you roll the feature out: you do not announce two separate sign-up campaigns, one for password reset and one for multifactor authentication, but a single one. People who register once, on a day they can sign in, are the ones who can help themselves later.

### Hybrid setups and password writeback

Many companies still keep an on-premises Active Directory and synchronise accounts to Entra ID, which the next modules cover. In that setup the real password is stored on-premises. If Jamie resets the password in the cloud and nothing carries it back, the cloud has the new password, the laptop that signs in against the domain still wants the old one, and Jamie is more confused than before. **Password writeback** sends the new password back to on-premises Active Directory. It must be switched on for SSPR to be useful in a hybrid company.

### Blocking bad passwords

SSPR makes passwords easy to change, so also make weak ones impossible. **Password protection** compares each new password with a list of commonly used and banned passwords and rejects matches, including simple variations. You can add your own banned terms, such as the company name, the street the office is on or the product names that staff would think of first. Without this check, a rule like "at least eight characters with a number" is happily satisfied by `Contoso2027!`, which an attacker who knows the company name would try early. The list is applied whenever a password is changed or reset, including through SSPR, so the self-service route cannot be used to choose a weak one.

### In practice

You enable SSPR for a pilot. In the admin center open **Protection**, then **Password reset**. Choose **Selected** and pick your pilot group. Set the number of methods required to two. Users register at `https://aka.ms/ssprsetup` and reset at `https://aka.ms/sspr`. Before announcing it, check that your pilot users actually have methods:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All"
Get-MgUserAuthenticationMethod -UserId "jlee@example.com"
```

The command lists each method registered for the user, such as a password method, a phone or the Authenticator app. A user with only the password entry has nothing to reset with. Send staff a short message telling them to register before they need it, and widen the policy once the pilot works.

### Common mistakes

- Turning SSPR on for everyone without telling staff to register.
- Allowing only one weak method such as email.
- Forgetting writeback in a hybrid setup, so the reset appears to work but the laptop still wants the old password.
- Asking the help desk to read a temporary password aloud over the phone without verifying who is calling.

### Key ideas

- SSPR proves identity with other methods than the password, registered in advance.
- Administrators choose who may use it, how many methods are required and which are allowed.
- Two methods and the Authenticator app are safer than one and a text message.
- Combined registration serves SSPR and multifactor authentication together.
- Hybrid companies need password writeback, and password protection blocks weak passwords.

### Key terms

- **SSPR**: self-service password reset.
- **Authentication method**: a way to prove identity, such as an app, phone, email or key.
- **Combined registration**: registering for SSPR and multifactor authentication in one step.
- **Password writeback**: sending a cloud password change to on-premises Active Directory.
- **Password protection**: blocking commonly used and banned passwords.

## Lesson 5: Sign-in logs

A week later, Jamie phones the help desk: "I can't get in". The tempting reply is to reset the password, but the problem may have nothing to do with it. Jamie may have been blocked by a Conditional Access policy, may not be assigned to the app, or may have been signing in from a place the policy does not trust. Entra ID records every sign-in and the reason for each result, and the help desk's best tool is to read that record first. In this lesson you will learn what the logs contain, how to read an entry, how to spot patterns that mean an attack, and how long the data lasts.

### Two logs with two purposes

Entra ID keeps two main logs. The **sign-in logs** record every attempt to sign in, successful or not. The **audit logs** record changes to the directory: a user created, a group member added, a role assigned, an app consented to. Use the sign-in log to answer "why could this person not get in" and the audit log to answer "who changed this, and when".

The logs do not last forever. Microsoft's data retention page lists seven days for both logs on the Free tier and 30 days with P1 or P2. If you need history for an investigation, a compliance requirement or a trend, you must send the logs to a **Log Analytics workspace** or a storage account, where you control retention. An incident discovered after two months with only 30 days of logs is a common regret.

### Reading one sign-in record

Open a sign-in entry and it tells a complete story. It shows who (the user), what (the application), when, from where (IP address and approximate location), on what (the device and browser) and how it ended (success or failure). It also records which Conditional Access policies applied and whether each was satisfied. For a failure you get an **error code** and a plain-language **failure reason**, for example the password was wrong, the account is disabled, multifactor authentication was not completed, access was blocked by Conditional Access, or the user is not assigned to the application.

Because each failure reason points to a different fix, reading it first saves time. It also gives you something specific to tell the user, instead of a guess. A wrong password calls for a reset, which Jamie can often do alone with SSPR from the previous lesson. A disabled account calls for a conversation with HR. A "not assigned" failure means adding Jamie to the Finance group, and a reset would have changed nothing.

### Interactive, non-interactive and service principal sign-ins

The log has separate views because not every sign-in is a person typing. An **interactive** sign-in is a human entering credentials or approving a prompt. A **non-interactive** sign-in happens when software acts for the user, such as an app silently renewing a token. A **service principal** sign-in is an app signing in as itself. When a user says they never signed in, remember that most of the entries you will find for them are non-interactive. The portal shows interactive sign-ins first, and you have to switch the view to see the others. If you filter only the interactive list while hunting for a suspicious token use, you will conclude that nothing happened when in fact the activity is one tab over. Apps on Jamie's phone renewing mail access in the background are the typical example.

### Patterns that mean an attack

Single events rarely tell you much. Patterns do. Many failed sign-ins for many different accounts from one address, each trying the same weak password, is **password spraying**: the attacker tries a few common passwords against every account instead of many passwords against one, to stay below lockout limits. A successful sign-in from London and another from a distant country ten minutes later is **impossible travel**, which suggests two different people are using the account. Entra ID Protection, a P2 feature, scores sign-ins and users automatically and marks **risky sign-ins** and **risky users**, but the logs let you see the raw evidence yourself. A practical habit is to sort a day's failures by IP address and then by user. One user with many failures from many addresses is usually someone who has forgotten their password. One address with a few failures against many users is the pattern to escalate, because the address, not the people, is the thing to block and the people are the ones to warn.

### In practice

Start from the user's own failure. In the admin center, open **Monitoring & health**, then **Sign-in logs**. Filter by Jamie's user name, then by **Status: Failure**, and open the most recent event. Read the **Failure reason**, then the **Conditional Access** tab to see which policy, if any, blocked it. The same data is available to scripts:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'jlee@example.com'" -Top 10 |
    Select-Object CreatedDateTime, AppDisplayName, IPAddress, @{n="Error";e={$_.Status.ErrorCode}}
```

The filter limits the query to one user, `-Top 10` returns the ten most recent, and the last line shows the time, the app, the address and the numeric error code. An `Error` of `0` means success. Any other number can be looked up in Microsoft's error-code reference. When you see failures for one user, look at the surrounding minutes, and when you see many users failing from one address, treat it as an incident and tell the security team.

### Common mistakes

- Resetting the password for every complaint without reading the log.
- Relying on logs that have already expired by the time an incident is found.
- Ignoring repeated failures from unfamiliar addresses.
- Reading a single event instead of the pattern around it.

### Key ideas

- Sign-in logs record every attempt, and audit logs record directory changes.
- Retention is short, seven days on Free and 30 days on P1 and P2, so export what you need to keep.
- Each failure has a reason and an error code that point to a different fix.
- Interactive, non-interactive and service principal sign-ins are shown separately.
- Patterns such as password spraying and impossible travel matter more than single events.

### Key terms

- **Sign-in log**: the record of every sign-in attempt and its result.
- **Audit log**: the record of changes made in the directory.
- **Error code**: the number that identifies why a sign-in failed.
- **Password spraying**: trying a few common passwords against many accounts.
- **Impossible travel**: successful sign-ins from places too far apart for one person.
- **Log Analytics**: an Azure service where logs can be stored and queried for longer.

## Lesson 6: Break-glass accounts, administrative units and custom roles

Everything so far assumes the system works. Now suppose a Conditional Access policy is misconfigured on Friday afternoon and requires a device that nobody has, and every administrator, including every Global Administrator, is locked out of the tenant. Or suppose Contoso's Berlin office has a help desk that should reset passwords for the people in Berlin and nobody else. Both problems are about handing out roles safely: keeping a way in when all else fails, and limiting each administrator to the part of the tenant they run. In this lesson you will learn how to build emergency access, how administrative units scope a role, and when a custom role is justified.

### Emergency access: the account for when everything else fails

A **break-glass account**, also called an emergency access account, is a highly privileged account kept for the situation where normal administrator sign-in is impossible. Microsoft's documentation lists causes such as an outage of the federation service your users sign in through, a mistake that locks every administrator out, the multifactor service being unavailable, or the last Global Administrator leaving the company. It recommends creating two or more such accounts.

They are built differently from ordinary accounts. They are **cloud-only**, which means they use the `*.onmicrosoft.com` domain and are not synchronised from on-premises Active Directory or federated, so nothing outside the cloud tenant can take them down. They hold the Global Administrator role as a permanent assignment, not an eligible one, because needing to activate a role through PIM is one of the things that can fail. They are for emergencies only, and normal administration never uses them.

### Protecting them without locking them

A powerful account that nobody uses is a tempting target, so protection matters. Microsoft's current guidance is to register a phishing-resistant method: a passkey (FIDO2) is recommended, and certificate-based authentication is an alternative if you already have a PKI. These methods satisfy the mandatory multifactor requirement for admin portals without tying the account to anybody's phone. Store the passkey and any recovery details in a safe, and record who may open it. Use two accounts with different keys in different places, so one lost safe is not a disaster.

Check that the accounts are excluded from any Conditional Access policy that blocks or restricts sign-in, because an enforced policy could stop them in exactly the emergency they exist for. Test the exclusion, and never test it by waiting for a real outage.

### Watching the account

Because it is so powerful, any use of a break-glass account must be noticed. Send the sign-in logs to Log Analytics and create an alert that fires on any sign-in by these accounts. A sign-in should be rare and always explained, so a firing alert is either a planned test or an incident. Decide before the emergency who receives the alert, and make sure it goes to more than one person and not to a mailbox that depends on the same tenant. Write down what the person who receives it should do: first confirm with the people who hold the safe whether a test or an emergency was under way, and if neither, treat it as a compromise, change the credentials and review the audit log for what the account did. After a real use, rotate the credentials.

### Administrative units: admins with a limited scope

Entra ID has no OUs, so how do you let the Berlin help desk manage only Berlin users? With an **administrative unit (AU)**: a container holding users, groups or devices that you choose. You then assign a role such as Helpdesk Administrator or User Administrator with the AU as its **scope**. That person can use the role over the members of the AU only. Creating AUs is available with a Free licence, but each administrator who holds a role over one needs P1, per Microsoft's licensing notes.

A **restricted management** AU goes further. Tenant-wide administrators cannot change the users in it unless they have been given a role over that AU specifically, which suits accounts such as executives, whom you do not want any Global Administrator's helper to be able to modify.

### Custom roles: when no built-in role fits

Sometimes the built-in roles are too broad. A **custom role** is one you build from a chosen set of individual permissions, for example a role that can only update the properties of app registrations. It can then be assigned at the tenant level, over an AU, or over a single object. Custom roles need Entra ID P1. Prefer a built-in role whenever one does the job: a custom role is something you now have to document, review and remember, and the cost of forgetting what it allows is the same as the cost of forgetting any other privilege.

### In practice

Create a break-glass account. Do this once, then store the passkey offline and record who may access it:

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All","RoleManagement.ReadWrite.Directory"
$pw = @{ Password = "<long random value>"; ForceChangePasswordNextSignIn = $false }
New-MgUser -DisplayName "Emergency Access 1" `
    -UserPrincipalName "emergency1@contoso.onmicrosoft.com" `
    -MailNickname "emergency1" -AccountEnabled -PasswordProfile $pw
```

The name uses the `onmicrosoft.com` domain on purpose. Give it Global Administrator in the admin center under **Roles & admins**, **Global Administrator**, **Add assignments**, then register its passkey. Next, create an AU for Berlin and add a user to it:

```powershell
Connect-MgGraph -Scopes "AdministrativeUnit.ReadWrite.All"
$au = New-MgDirectoryAdministrativeUnit -DisplayName "Berlin office"
$user = Get-MgUser -UserId "jlee@example.com"
New-MgDirectoryAdministrativeUnitMemberByRef -AdministrativeUnitId $au.Id `
    -BodyParameter @{ "@odata.id" = "https://graph.microsoft.com/v1.0/directoryObjects/$($user.Id)" }
```

The first command creates the AU and keeps the result in `$au`. The member command adds a user by pointing to the user's directory object. Now assign the role with the AU as its scope: in **Roles & admins**, pick **Helpdesk Administrator**, choose **Add assignments**, and select the AU. Sign in as that help desk user and confirm that a password reset works for a Berlin user and is refused for anyone outside Berlin. Schedule a test sign-in of the break-glass account, confirm the alert fires, and rotate the credentials afterwards.

### Common mistakes

- Having only one break-glass account, or none, and finding out during an outage.
- Tying the account to one person's phone, to on-premises Active Directory or to a custom domain that may be the thing that failed.
- Creating the account but never alerting on its sign-ins, so misuse goes unseen.
- Assigning tenant-wide Helpdesk Administrator to site staff instead of scoping the role to an administrative unit.
- Building a custom role when a built-in role already does the job.

### Key ideas

- Break-glass accounts are cloud-only, permanent Global Administrators, kept at two or more, for emergencies only.
- Protect them with phishing-resistant methods, exclude them from blocking policies, and alert on every sign-in.
- An administrative unit scopes a role to part of the tenant, since there are no OUs.
- Restricted management protects sensitive accounts from tenant-wide administrators.
- Custom roles fill gaps in the built-in set and need P1, so use built-in roles first.

### Key terms

- **Break-glass account**: an emergency Global Administrator account kept for when normal sign-in fails.
- **Cloud-only account**: an account that exists only in Entra ID and does not depend on on-premises systems.
- **Passkey (FIDO2)**: a phishing-resistant sign-in credential, often a hardware key.
- **Administrative unit**: a container used to limit the scope of a role.
- **Restricted management**: an administrative unit setting that blocks tenant-wide administrators from changing its members.
- **Custom role**: a role built from chosen individual permissions.
- **Scope**: the part of the tenant a role assignment applies to.
