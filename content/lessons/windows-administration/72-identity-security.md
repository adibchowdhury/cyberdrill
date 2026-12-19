# Module 72: Identity Security

In a cloud environment, the sign-in is the new perimeter. Attackers rarely break through a firewall: they steal or guess a password and log in. **Identity security** is the set of controls in Microsoft Entra ID that make a stolen password worth very little. In this module you will require multi-factor authentication, write Conditional Access policies that decide when to ask for it, limit standing admin rights with Privileged Identity Management, respond to risky sign-ins, and protect the emergency accounts that keep you from locking yourself out.

Licensing matters here. Security defaults (a fixed set of protections) are free. Conditional Access needs Microsoft Entra ID P1, and Privileged Identity Management and risk-based policies need P2 (or the equivalent in a Microsoft 365 plan). Check the tenant's licences before you plan a rollout.

## Lesson 1: Multi-factor authentication

**Multi-factor authentication (MFA)** asks for two or more proofs of identity from different categories: something you know (a password), something you have (a phone or security key), or something you are (a fingerprint or face). A stolen password alone then no longer opens the account.

### Key ideas
- Methods differ a lot in strength. **Passkeys and FIDO2 security keys**, **Windows Hello for Business** and **certificate-based authentication** are **phishing-resistant**: they are tied to the real sign-in site, so a fake page cannot capture them. The **Microsoft Authenticator** app (with number matching) is strong. **SMS and voice calls** are the weakest MFA methods because phone numbers can be hijacked, so use them only when nothing better is possible.
- Users must **register** their methods before they can use them. In Entra ID you manage which methods are allowed in the **Authentication methods policy**.
- The old **per-user MFA** setting switches MFA on for individual accounts. Prefer Conditional Access (lesson 2), which is targeted and easier to audit. Do not mix the two without a plan.
- **Security defaults** are a one-switch option for small tenants: they require all users to register for MFA, require MFA for administrators, and block legacy authentication. They cannot be customised, and you turn them off when you move to Conditional Access.
- A **Temporary Access Pass (TAP)** is a time-limited code an administrator issues so a user can sign in and register a new method, for example on a new phone.
- Users forget phones. Plan for lost devices, new staff and people travelling, before you enforce anything.

### In practice
- Review the allowed methods in the Entra admin centre under **Protection > Authentication methods**.
- Check which methods a user has registered with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All"
Get-MgUserAuthenticationMethod -UserId "avery.chen@contoso.com"
```

- Roll out in groups: a pilot group first, then departments, with clear instructions and a help desk script for registration problems.
- Announce the date, explain why, and show users the registration page (`https://aka.ms/mysecurityinfo`).

### Common mistakes
- Treating SMS as equal to an authenticator app or security key.
- Enforcing MFA before users have registered a method, which locks people out.
- Leaving old per-user MFA states in place while also adding Conditional Access, so nobody knows which rule applies.
- Having no recovery path for a lost phone.

### Key terms
- **MFA**: requiring two or more proofs of identity from different categories.
- **Phishing-resistant MFA**: methods, such as passkeys and FIDO2 keys, that cannot be captured by a fake sign-in page.
- **Security defaults**: a free, fixed set of baseline protections.
- **Temporary Access Pass**: a time-limited code used to sign in and register a method.

## Lesson 2: Conditional Access

**Conditional Access** is Entra ID's policy engine. Each policy is an if-then rule: if a user signs in under these conditions, then require this control. It lets you ask for MFA when it matters instead of every time, and block what should never be allowed.

{{visual:conditional-access-gate}}

### Key ideas
- A policy has **assignments** (who, which apps, which conditions) and **access controls**. The conditions, called **signals**, include user or group, target application, device platform, location, client app and sign-in risk.
- The **grant controls** are: block access, or allow it after requiring MFA, a **compliant device** (one Intune reports as meeting your rules), a Microsoft Entra hybrid joined device, or an **authentication strength**. **Session controls** limit what happens after sign-in, such as sign-in frequency.
- An **authentication strength** names the set of methods that satisfy a policy. Microsoft provides built-in strengths, including *Multifactor authentication* and *Phishing-resistant MFA*. Use phishing-resistant MFA for administrators.
- **Legacy authentication** (older protocols such as POP, IMAP and basic SMTP authentication) cannot do MFA, so attackers use it to bypass MFA. Block it with a policy that targets **Other clients** (legacy authentication clients).
- When several policies match a sign-in, **all** of them apply: access is allowed only if every grant control is met, and any block wins.
- **Report-only mode** evaluates a policy and records the result in the sign-in logs without enforcing it. The **What If** tool tests a policy against a made-up sign-in. Use both before turning a policy on.
- Exclude your emergency access accounts from policies (lesson 5), and review exclusions often.

### In practice
- Create policies in the Entra admin centre under **Protection > Conditional Access**. A sensible starting set is: require MFA for all users, block legacy authentication, require phishing-resistant MFA for admin roles.
- Start each policy in **Report-only**, wait about a week, read the results in the sign-in log (the **Conditional Access** tab of each event), fix surprises, then switch the policy to **On**.
- List what exists with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgIdentityConditionalAccessPolicy |
    Select-Object DisplayName, State
```

- Document each policy: its purpose, who it covers, who is excluded and why.

### Common mistakes
- Turning on "require MFA for all users and all apps" without excluding the emergency accounts, then locking everyone out.
- Skipping report-only mode.
- Forgetting legacy authentication, so attackers simply use an older protocol.
- Creating many overlapping policies nobody can explain. Keep the set small and named clearly.

### Key terms
- **Conditional Access**: if-then policies that decide access at sign-in.
- **Signal**: a condition a policy uses, such as location or device.
- **Grant control**: what must be true to allow access, such as MFA.
- **Authentication strength**: a named set of MFA methods that satisfies a policy.
- **Report-only mode**: evaluate a policy without enforcing it.

## Lesson 3: Privileged Identity Management

Administrator accounts are the most valuable targets. **Privileged Identity Management (PIM)** removes permanent admin rights: a person holds a role only while they need it, with approval and a record.

### Key ideas
- Without PIM, an administrator holds a role such as Global Administrator all day, every day. If their account is compromised, so is the whole tenant.
- With PIM, assignments are **eligible**: the person is allowed to hold the role but must **activate** it first. An **active** assignment is in effect now. Activation is **time-bound** (for example one to eight hours) and then expires on its own.
- Each role has settings: the maximum activation time, whether MFA is required, whether a justification or ticket number is needed, and whether an **approver** must agree.
- PIM keeps an audit history of who activated which role, when and why, and can send alerts. **Access reviews** make owners confirm regularly that people still need their eligible roles.
- This is least privilege applied over time. Also pick the **least powerful role** that does the job: a Helpdesk Administrator does not need Global Administrator.
- Some assignments stay permanent by design. The emergency access accounts (lesson 5) are the usual example.
- PIM needs Microsoft Entra ID P2 (or Governance licensing), and the people who use it are licensed too.

### In practice
- In the Entra admin centre open **Identity governance > Privileged Identity Management > Microsoft Entra roles**. Review role settings, then convert permanent assignments to eligible ones.
- An administrator activates a role under **My roles**, enters a justification and, if required, waits for approval.
- List who is eligible with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "RoleEligibilitySchedule.Read.Directory"
Get-MgRoleManagementDirectoryRoleEligibilitySchedule -ExpandProperty Principal |
    Select-Object RoleDefinitionId, @{n="Who";e={$_.Principal.AdditionalProperties.displayName}}
```

- Count your Global Administrators. Microsoft recommends having fewer than five.

### Common mistakes
- Making everyone eligible for Global Administrator when a narrower role would do.
- Setting activation to the maximum time "to be convenient".
- Requiring approval with only one approver, who is then on holiday during an incident.
- Converting every account to eligible and forgetting that one account must stay active (the emergency accounts).

### Key terms
- **PIM**: Privileged Identity Management, which gives roles just in time.
- **Eligible assignment**: permission to activate a role, not holding it yet.
- **Active assignment**: a role that is in effect now.
- **Activation**: the time-limited act of switching an eligible role on.
- **Access review**: a recurring check that people still need access.

## Lesson 4: Risky sign-ins

Some sign-ins look wrong: a login from an anonymous network, or a password that appeared in a leaked list. **Microsoft Entra ID Protection** scores these events so you can respond automatically.

### Key ideas
- There are two kinds of risk. **Sign-in risk** is the chance that this particular sign-in was not the real owner. **User risk** is the chance that the account itself is compromised.
- Risk is rated **low, medium or high**. Detections include sign-ins from anonymous IP addresses such as Tor, impossible travel between distant places, unfamiliar sign-in properties, and credentials found in leaks.
- You respond with Conditional Access. A common pattern is: medium or high **sign-in risk** requires MFA, and high **user risk** requires a secure password change. Passwordless users and blocked scenarios need different handling, so read the options.
- A user can remediate their own risk (complete MFA, change their password) only if they have registered for MFA and, for password changes in a hybrid setup, **password writeback** works. Otherwise they are stuck until an administrator steps in.
- Administrators review **Risky users** and **Risky sign-ins** reports. They can **confirm compromised** (raising the user to high risk) or **dismiss** (marking it safe), and should reset credentials and revoke sessions when an account is truly compromised.
- Risk-based policies need Microsoft Entra ID P2. Without it, the sign-in logs are still your main source of evidence.
- Always investigate the cause. A user who really did travel is not an attacker; ten failed logins from another country followed by a success probably is.

### In practice
- Review **Protection > Identity Protection > Risky users** and **Risky sign-ins** regularly, not only after an alert.
- Query the sign-in log for the last week with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'avery.chen@contoso.com'" -Top 20 |
    Select-Object CreatedDateTime, IPAddress, AppDisplayName, Status
```

- For a confirmed compromise: reset the password, revoke refresh tokens (**Revoke sessions** on the user), check the mailbox for forwarding rules, and review which apps the account touched.
- Write down what happened and which policy would have stopped it.

### Common mistakes
- Setting a block action on medium risk, so legitimate users are locked out constantly with no self-service way back.
- Dismissing risk without looking at it.
- Resetting a password but leaving existing sessions and tokens active.
- Ignoring the alert because "MFA is on", when an attacker may have tricked a user into approving it.

### Key terms
- **Sign-in risk**: the likelihood a given sign-in was not by the account owner.
- **User risk**: the likelihood the account is compromised.
- **Identity Protection**: the Entra feature that detects and scores risk.
- **Revoke sessions**: invalidate a user's refresh tokens so they must sign in again.

## Lesson 5: Emergency access accounts

A misconfigured Conditional Access policy can lock every administrator out of the tenant, and so can an outage of the MFA service. **Emergency access accounts**, also called **break-glass accounts**, are your way back in.

### Key ideas
- Create **at least two** cloud-only accounts, not tied to any one person. Use the tenant's `onmicrosoft.com` domain, so they do not depend on a federated or on-premises identity system that may itself be down.
- Give them the **Global Administrator** role as a permanent (active) assignment, not an eligible PIM one, because PIM itself needs a working sign-in.
- Give each a very long, random password, split between two or more trusted people, and store it offline in a safe. Never use these accounts day to day.
- Microsoft now requires MFA for administrator sign-in to its admin portals, so break-glass accounts need a method too. A **phishing-resistant** one, such as a FIDO2 security key or passkey stored in a safe, is recommended, and different accounts should use different methods.
- Exclude them from Conditional Access policies that could block them, but compensate with **monitoring**: any sign-in to these accounts should raise an alert, for example from the sign-in logs sent to Azure Monitor (Log Analytics) with an alert rule. They should almost never be used.
- **Test** them on a schedule (for example every three months), then confirm the alert fired and the passwords still work.

### In practice
- Name them clearly, for example `emergency-admin-01@contoso.onmicrosoft.com`, so nobody mistakes them for normal users.
- Add the accounts to a group (for example `CA-Exclude-Emergency`) and exclude that group from each Conditional Access policy, so a new policy needs one exclusion, not many.
- Write a short runbook: where the credentials are, who may use them, how to test, and how to rotate the passwords afterwards.
- Check that exactly the intended accounts are excluded:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgIdentityConditionalAccessPolicy |
    Select-Object DisplayName, @{n="ExcludedGroups";e={$_.Conditions.Users.ExcludeGroups -join ", "}}
```

### Common mistakes
- Creating only one account, or creating accounts that depend on a single phone or person.
- Excluding them from policies but never monitoring them, so abuse goes unnoticed.
- Using a break-glass account for routine admin work.
- Never testing, then finding the stored password is wrong during a real outage.

### Key terms
- **Emergency access account**: a protected cloud-only Global Administrator used only when normal admin access fails.
- **Break-glass**: a common name for such an account.
- **Exclusion group**: a group excluded from Conditional Access policies.
- **Alert rule**: an automatic notification when a defined event, such as an emergency sign-in, occurs.
