# Module 72: Identity Security

In a cloud environment, the sign-in is the new perimeter. Attackers rarely break through a firewall: they steal or guess a password and log in. **Identity security** is the set of controls in Microsoft Entra ID that make a stolen password worth very little. In this module you will require multi-factor authentication, write Conditional Access policies that decide when to ask for it, limit standing admin rights with Privileged Identity Management, respond to risky sign-ins, and protect the emergency accounts that keep you from locking yourself out.

Licensing matters here. Security defaults (a fixed set of protections) are free. Conditional Access needs Microsoft Entra ID P1, and Privileged Identity Management and risk-based policies need P2 (or the equivalent in a Microsoft 365 plan). Check the tenant's licences before you plan a rollout.

## Lesson 1: Multi-factor authentication

Passwords fail in boring ways. People reuse them, type them into fake web pages and choose ones that are easy to guess, and once an attacker has the password, nothing else stands between them and the mailbox. Multi-factor authentication closes that gap by asking for a second proof that a password thief does not have. This lesson explains what the factors are, why some methods are much stronger than others, and how to roll MFA out at Contoso Ltd, our example company, without locking its staff out. By the end you should be able to choose sign-in methods for a tenant and plan their introduction.

### Why one password is not enough

Imagine Avery Chen, who works in Contoso's finance team. Avery uses the same password for a streaming site that later suffers a breach. The password appears in a list sold online. An attacker tries it against Contoso's sign-in page, and it works. Nothing about the sign-in looks unusual to the system: the right name and the right password were supplied.

Multi-factor authentication, or **MFA**, changes that. It requires proofs from at least two different categories: something you **know** (a password or PIN), something you **have** (a phone, or a hardware security key) and something you **are** (a fingerprint or face). The categories matter. Two passwords are still only one category, so a thief who learns one can learn the other. A password plus a code from Avery's phone needs the attacker to hold the phone as well, which a leaked list cannot provide.

### Methods differ a great deal in strength

MFA is not one thing, because the second factor can be delivered in several ways, and they resist attack to very different degrees. The main methods in Microsoft Entra ID are these:

| Method | What the user does | How strong it is |
| --- | --- | --- |
| Passkey or FIDO2 security key | Touches a key or uses a fingerprint or PIN on a device | Phishing-resistant |
| Windows Hello for Business | Signs in with a PIN or face on a registered Windows device | Phishing-resistant |
| Certificate-based authentication | Presents a certificate held on the device or a smart card | Phishing-resistant |
| Microsoft Authenticator app | Approves a prompt and types a number shown on the sign-in screen | Strong |
| Other authenticator apps (time-based codes) | Types a six-digit code that changes every 30 seconds | Moderate |
| SMS text message or voice call | Types a code received by text or phone call | Weakest |

The word to understand is **phishing-resistant**. In a phishing attack, the attacker builds a page that looks like the real sign-in page and persuades the user to type credentials into it. The fake page can pass on anything the user types, including a six-digit code, and sign in as the user in real time. A passkey or security key defeats this because it is bound to the genuine sign-in address: the key will not answer a request that comes from a lookalike site, so there is nothing for the fake page to capture.

The Authenticator app is a strong middle ground. Its **number matching** feature shows a two-digit number on the sign-in screen that the user must type into the app, so a user cannot approve a request they did not start by tapping "Approve" out of habit. SMS and voice calls sit at the bottom. A phone number can be moved to an attacker's SIM card by tricking the mobile carrier, and messages can be intercepted, so use them only where nothing better is possible.

### Registering methods and controlling what is allowed

A method does nothing until the user has **registered** it, which means linking it to their account, for example by scanning a QR code with the Authenticator app. Users do this on the security information page at `https://aka.ms/mysecurityinfo`, which is also where they add a second method as a backup.

As an administrator you decide which methods the tenant accepts in the **Authentication methods policy** (Entra admin centre, **Protection > Authentication methods**). You can allow a method for everyone or for chosen groups. A sensible direction for Contoso is to switch on passkeys and the Authenticator app for everyone, and to move SMS to a small group of people who cannot use anything else.

Users lose phones and start new jobs, so you need a way to let someone register a method when they cannot sign in with MFA yet. A **Temporary Access Pass (TAP)** solves this. It is a time-limited code that an administrator issues. The user signs in with it, registers a proper method, and the pass expires on its own. TAPs are also the normal way to onboard a new employee with no method registered.

### Three ways to require MFA

Registering a method is not the same as requiring it. Entra ID gives you three ways to demand it, and you should know which one you are using.

**Security defaults** are a free, one-switch bundle for small tenants. They require every user to register for MFA, require MFA for administrators and for sensitive actions such as using the Azure portal, and block legacy authentication, which is covered in the next lesson, and the device code flow. You cannot customise them, and you turn them off when you move to Conditional Access.

**Per-user MFA** is the older setting that switches MFA on for individual accounts. It works, but it is blunt: the user is asked every time the rules say so, and it is hard to audit.

**Conditional Access** policies are the recommended approach, because they let you ask for MFA only when the situation calls for it, and they can require a specific strength of method. The next lesson teaches them. Do not leave old per-user states in place while adding Conditional Access policies, because then nobody can say which rule produced a prompt.

### Rolling it out without a lockout

Enforcing MFA before users have registered a method is the classic way to lock people out. The sequence that works is: announce the date and the reason, ask users to register in advance at the security information page, and enforce it for a **pilot group** such as the IT department first. Fix what the pilot finds, then widen to departments. Give the help desk a script for the usual problems: a new phone, a lost phone, a user abroad with no signal. Also plan for the case where the person who lost the phone is an administrator, which is why lesson 5 teaches emergency accounts.

### In practice

- Review the allowed methods in the Entra admin centre under **Protection > Authentication methods**.
- Check which methods a user has registered with Microsoft Graph PowerShell. `Connect-MgGraph` signs in with only the permission named in `-Scopes`, and `Get-MgUserAuthenticationMethod` lists the methods registered to one account. The output shows the type of each method but never the secret itself:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All"
Get-MgUserAuthenticationMethod -UserId "avery.chen@contoso.com"
```

- Roll out in groups: a pilot group first, then departments, with clear instructions and a help desk script for registration problems.

### Common mistakes

- Treating SMS as equal to an authenticator app or security key.
- Enforcing MFA before users have registered a method, which locks people out.
- Leaving old per-user MFA states in place while also adding Conditional Access, so nobody knows which rule applies.
- Having no recovery path for a lost phone.

### Key ideas

- MFA needs proofs from different categories: know, have, are.
- Phishing-resistant methods (passkeys, FIDO2 keys, Windows Hello for Business, certificates) cannot be captured by a fake sign-in page. The Authenticator app with number matching is strong. SMS and voice are weakest.
- Users must register methods; the Authentication methods policy controls which are allowed.
- A Temporary Access Pass lets a user register a method without one.
- Security defaults, per-user MFA and Conditional Access are three ways to require MFA. Prefer Conditional Access.
- Roll out to a pilot group first and plan for lost devices.

### Key terms

- **MFA**: requiring two or more proofs of identity from different categories.
- **Phishing-resistant MFA**: methods, such as passkeys and FIDO2 keys, that cannot be captured by a fake sign-in page.
- **Number matching**: the Authenticator app asks the user to type a number shown on the sign-in screen.
- **Security defaults**: a free, fixed set of baseline protections.
- **Temporary Access Pass**: a time-limited code used to sign in and register a method.

## Lesson 2: Conditional Access

Requiring MFA for everyone, every time, is safe but irritating, and some situations need more than MFA, or no access at all. Conditional Access is the policy engine in Entra ID that lets you decide, per sign-in, what is required. This lesson shows how a policy is built, how Entra ID combines several policies, and how to test a policy so that it does not lock the company out on the day you switch it on. You will finish able to design a small, safe starting set of policies for Contoso Ltd.

### What a policy is

Every Conditional Access policy is an if-then rule. The "if" part is called the **assignments**: which users or groups the policy covers, which applications they are signing in to, and optional conditions such as the device platform, the location or the kind of app. The "then" part is the **access control**: what must be true before the sign-in is allowed. The conditions you test are called **signals**, because each one is a fact Entra ID learns about the sign-in.

Follow the sign-in in the diagram. A user enters their credentials, Entra ID gathers the signals, checks every policy, and then either allows the sign-in, asks for more, or blocks it.

{{visual:conditional-access-gate}}

For example, Contoso might have the policy "if any user signs in to any application from outside the office network, then require MFA". Inside the office, the user is not asked. This is the main benefit of Conditional Access over a blanket rule: the extra step appears where the risk is.

### Grant controls and session controls

The access control has two parts. **Grant controls** decide whether access is given at all. The options are to block access, or to allow it after one or more requirements are met: MFA, a **compliant device** (a device that Microsoft Intune reports as meeting your rules, such as encryption on and a current update level), a Microsoft Entra hybrid joined device, or an **authentication strength**. When you choose several requirements you pick whether the user needs all of them or just one.

An **authentication strength** names the set of methods that satisfies the policy. Microsoft provides built-in strengths, including *Multifactor authentication*, *Passwordless MFA* and *Phishing-resistant MFA*. This links straight back to lesson 1: you can require phishing-resistant methods for administrators while letting ordinary staff use the Authenticator app.

**Session controls** apply after the sign-in. A common one is **sign-in frequency**, which forces the user to sign in again after a set time, such as every day on an unmanaged device.

### Legacy authentication and why you block it

Older protocols, such as POP, IMAP and basic authentication for SMTP, send only a username and a password. They have no way to show an MFA prompt, so an attacker with a stolen password can use them to sign in and skip MFA altogether. This is called **legacy authentication**. A policy that targets **Other clients** (and Exchange ActiveSync clients) with the control "Block access" shuts this route. Check first that no business application still depends on it, because blocking it breaks anything that does, such as an old scanner that emails documents.

### How several policies combine

Contoso will not have one policy, and a sign-in can match several. Entra ID evaluates every policy that applies and enforces **all** of them. Access is allowed only if every grant control from every matching policy is satisfied, and a single block wins over everything. There is no ordering and no "first match" as in a firewall list. Two consequences follow. A user may be asked for more than you expect when policies stack up. And an exclusion in one policy does not exempt the user from the others. Keep the set small and give each policy a name that says what it does, such as `CA01 Require MFA for all users`.

### Testing before enforcing

A policy has three states: **On**, **Off** and **Report-only**. In report-only mode Entra ID evaluates the policy for each sign-in and records what would have happened, without enforcing it. You read the result in the sign-in log: open an event and look at the **Conditional Access** tab. The **What If** tool goes one step further, because you can describe a made-up sign-in (this user, this app, this location) and see which policies would apply, without anyone signing in.

The safe routine is: create the policy in report-only, wait about a week so that real traffic exercises it, read the results, fix the surprises (a service account that would have been blocked, a country you forgot), and only then switch it to On. Always exclude the emergency access accounts (lesson 5) and review exclusions regularly.

### In practice

- Create policies in the Entra admin centre under **Protection > Conditional Access**. A sensible starting set is: require MFA for all users, block legacy authentication, require phishing-resistant MFA for admin roles.
- List what exists and its state with Microsoft Graph PowerShell. `Get-MgIdentityConditionalAccessPolicy` returns every policy, and `Select-Object` keeps just the name and state, which will read `enabled`, `disabled` or `enabledForReportingButNotEnforced`:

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

### Key ideas

- A policy is if-then: assignments and signals decide when it applies; grant and session controls decide what happens.
- Grant controls block, or require MFA, a compliant device or an authentication strength. Use phishing-resistant strengths for administrators.
- Legacy authentication cannot do MFA, so block it.
- All matching policies apply, and any block wins.
- Test with report-only mode and What If before switching a policy on.

### Key terms

- **Conditional Access**: if-then policies that decide access at sign-in.
- **Signal**: a condition a policy uses, such as location or device.
- **Grant control**: what must be true to allow access, such as MFA.
- **Session control**: a limit that applies after sign-in, such as sign-in frequency.
- **Authentication strength**: a named set of MFA methods that satisfies a policy.
- **Report-only mode**: evaluate a policy without enforcing it.

## Lesson 3: Privileged Identity Management

An administrator account is worth far more to an attacker than an ordinary one, and most administrators hold their powers all day although they use them for minutes. Privileged Identity Management closes that window. This lesson explains the problem of standing privileges, how eligible and active assignments work, what you configure for each role and how to review who has access. You should come away able to turn Contoso's permanent administrators into just-in-time ones.

### The problem with standing admin rights

Suppose Sam Okafor at Contoso is a Global Administrator, the most powerful role in the tenant. Sam uses it for perhaps an hour a week. For the other 167 hours the role is still switched on, so if an attacker steals Sam's session on a Tuesday afternoon while Sam is reading email, the attacker gets the whole tenant. A privilege that is held permanently is available permanently, to whoever controls the account.

The principle of **least privilege** says people should have only the access they need. **Privileged Identity Management (PIM)** applies it over time as well as in size: a person holds a powerful role only while they are actually doing the work, and the grant is recorded.

### Eligible and active assignments

Without PIM, a role is simply assigned and is in effect. With PIM, there are two kinds of assignment. An **active** assignment is in effect now. An **eligible** assignment means the person is allowed to hold the role but does not hold it yet. To use it they must **activate** it, which switches the role on for a limited time, for example one to eight hours (the maximum you can set is 24 hours), after which it ends by itself.

So Sam becomes eligible for Global Administrator. On Tuesday afternoon Sam holds no admin rights at all, and the stolen session is worth little. When Sam needs to create a policy, Sam goes to **My roles** in PIM, chooses the role, types a reason (a ticket number is common) and activates it. An attacker who has only a password cannot do that, because activation can itself demand MFA.

### What you configure for each role

Each role has its own settings, and these are where the protection comes from:

| Setting | What it controls |
| --- | --- |
| Maximum activation duration | How long the role stays on before it expires |
| Require MFA on activation | Whether the person must prove their identity again |
| Require justification or ticket | Whether a reason is recorded |
| Require approval | Whether another person, the **approver**, must agree first |
| Notifications | Who is told when the role is activated |

The right settings depend on the role. Global Administrator might need MFA, a ticket number and approval by two people, while a low-impact role needs only a justification. Choose approvers who will be reachable during an incident, and name more than one.

Think about what each setting costs as well as what it protects. Every extra step slows down an administrator who is fixing an outage at two in the morning, so reserve approval for roles where a mistake or a stolen session would be most damaging. A short activation window is cheap and effective, because the role disappears on its own even if the administrator forgets, and an attacker who activates it gets a few hours at most. Justification text matters later too: when an audit asks why Sam held Global Administrator last Thursday, "ticket 4821, update sign-in policy" is an answer, while a blank field is not.

### Choosing the right role

PIM does not make a bad role choice safe. Entra ID has many built-in roles, and the best protection is often to pick a narrower one. A person who resets passwords needs the Helpdesk Administrator or Password Administrator role, not Global Administrator. Microsoft recommends keeping the number of Global Administrators small; fewer than five is its guidance. Count yours.

The same idea reaches beyond directory roles. PIM can also manage eligibility for Azure resource roles, such as Owner on a subscription, and for membership of groups. The habit is the same in each case: find the powerful assignments, ask whether anyone needs them continuously, and where the answer is no, make them eligible. A practical order is to start with the roles that can change everything (Global Administrator, Privileged Role Administrator, and Owner on production subscriptions) and work down.

### Audit history and access reviews

PIM keeps a record of who activated which role, when and for what reason, and it can raise alerts, for example when a role is activated outside working hours or when there are too many permanent Global Administrators. People also accumulate eligibility they no longer need. An **access review** is a recurring check in which the role's owner or the people themselves confirm each assignment is still required, and what is not confirmed is removed.

Some assignments stay permanent on purpose. The emergency access accounts of lesson 5 are the usual example, because they must work when PIM or MFA does not. PIM requires Microsoft Entra ID P2 or Governance licensing, and the people who use it must be licensed.

### In practice

- In the Entra admin centre open **Identity governance > Privileged Identity Management > Microsoft Entra roles**. Review each role's settings, then convert permanent assignments to eligible ones, keeping the emergency accounts active.
- An administrator activates a role under **My roles**, enters a justification and, if required, waits for approval.
- List who is eligible with Microsoft Graph PowerShell. The command asks for every eligibility schedule and expands the person behind each one; `RoleDefinitionId` identifies the role and `Who` is the display name:

```powershell
Connect-MgGraph -Scopes "RoleEligibilitySchedule.Read.Directory"
Get-MgRoleManagementDirectoryRoleEligibilitySchedule -ExpandProperty Principal |
    Select-Object RoleDefinitionId, @{n="Who";e={$_.Principal.AdditionalProperties.displayName}}
```

- Count your Global Administrators and reduce the number if it is high.

### Common mistakes

- Making everyone eligible for Global Administrator when a narrower role would do.
- Setting activation to the maximum time "to be convenient".
- Requiring approval with only one approver, who is then on holiday during an incident.
- Converting every account to eligible and forgetting that the emergency accounts must stay active.

### Key ideas

- Standing admin rights are a standing target.
- Eligible means allowed to activate; active means in effect now; activation is time-limited and ends by itself.
- Each role's settings set the duration, MFA, justification and approval.
- Choose the least powerful role that does the job.
- PIM records activations, and access reviews remove access that is no longer needed.
- PIM needs Entra ID P2 or Governance licensing.

### Key terms

- **PIM**: Privileged Identity Management, which gives roles just in time.
- **Eligible assignment**: permission to activate a role, not holding it yet.
- **Active assignment**: a role that is in effect now.
- **Activation**: the time-limited act of switching an eligible role on.
- **Approver**: a person who must agree before a role is activated.
- **Access review**: a recurring check that people still need access.

## Lesson 4: Risky sign-ins

Some sign-ins look wrong even though the password was correct: one comes through an anonymous network, another from a country the user has never visited, and a password may have turned up in a leaked list. Conditional Access with fixed rules cannot see these patterns, but Entra ID Protection can. This lesson explains how risk is measured, what the two kinds of risk mean, how to turn them into automatic responses and how to investigate an account you think is compromised.

### Two kinds of risk

**Microsoft Entra ID Protection** watches sign-ins and accounts and gives each a risk rating of **low, medium or high**. It tracks two separate things, and mixing them up leads to the wrong response.

**Sign-in risk** is the likelihood that this particular sign-in was not made by the real account owner. Examples of detections are a sign-in from an anonymous IP address such as the Tor network, an unfamiliar combination of device, location and network for that user, and **impossible travel**, where the same account signs in from two places too far apart to reach in the time between them. A related detection, atypical travel, flags a location that does not fit the user's usual pattern. Sign-in risk belongs to one event.

**User risk** is the likelihood that the account itself is compromised. The best-known cause is **leaked credentials**: Microsoft finds the user's name and password in data posted by criminals. User risk belongs to the account and stays until it is fixed.

Take Avery Chen again. If the leaked password from lesson 1 is found by Microsoft, Avery's *user risk* becomes high even though Avery has not signed in anywhere new. If someone then uses it from an anonymous network, the *sign-in risk* of that event is high as well.

### Responding automatically with Conditional Access

Risk is only useful if something acts on it, and that something is a Conditional Access policy, which can use sign-in risk and user risk as signals. Two policies form Microsoft's recommended starting point:

1. If **sign-in risk** is medium or high, require MFA. A real owner passes the check and carries on; an attacker with only the password stops.
2. If **user risk** is high, choose the grant control **Require risk remediation**. For a user with a password, Entra ID asks for MFA and then a secure **password change**, because the old password is known to be exposed. For a passwordless user it revokes their sessions so they must sign in again.

Microsoft says to create these as two separate policies and never to put both risk conditions in one policy. The older risk policies inside Identity Protection itself are being retired in favour of these Conditional Access policies.

Read them as two questions. The first asks, "is this sign-in probably the owner?" and checks by asking for MFA. The second asks, "can we still trust this password at all?" and checks by forcing a new one. Because they answer different questions, a tenant normally has both. Both policies fix the problem without calling the help desk. They have limits. A user can solve the challenge themselves only if they have registered for MFA, and a hybrid user's new password only reaches on-premises Active Directory if **password writeback** is set up. A user with no registered method is stuck until an administrator steps in. Be careful with blocking: a policy that blocks every medium-risk sign-in will lock out real people, such as someone on a hotel network, with no way back.

Risk-based policies need Microsoft Entra ID P2. Without it, the sign-in log is still the main evidence.

### What an administrator does with the reports

Under **Protection > Identity Protection** there are two reports: **Risky users** and **Risky sign-ins**. Review them regularly, not only after an alert. For each entry you decide what it means, and the answer depends on the evidence. A user who really did fly to Lisbon and signed in from a hotel is not an attacker. Ten failed sign-ins from another country, followed by a success, probably is.

You can then record your decision. **Confirm user compromised** raises the user to high risk. **Dismiss user risk** marks the user as safe and clears it, and you should do that only after you have looked. Do not dismiss risk simply to make the report empty.

### Cleaning up a confirmed compromise

Resetting the password is the step everyone remembers and it is not enough. An attacker who signed in earlier holds a **refresh token**, a long-lasting credential that lets an app keep a session without asking for the password again. A new password does not cancel it, so an attacker who already holds a token can carry on working after you think you have locked them out. The token stops working only when you revoke it. Work through the following:

1. Reset the password.
2. **Revoke sessions** on the user account, which invalidates the refresh tokens so every device must sign in again.
3. Check the mailbox for **forwarding rules** and inbox rules the attacker may have added to copy or hide mail.
4. Review the apps the account used and the sign-in log for what the attacker touched.
5. Write down what happened and which policy would have stopped it.

The last step is how the next attack is prevented. If the compromise began with a user approving a prompt they did not start, the fix may be turning on number matching and moving that person to a phishing-resistant method, not only resetting a password.

Keep a record of the decision as well. Entra ID Protection stores who confirmed or dismissed each risk, and the sign-in log keeps the events, so a later reviewer can see what you saw and why you acted as you did. An investigation that exists only in someone's memory has to be redone the next time the same account is flagged.

### In practice

- Review **Protection > Identity Protection > Risky users** and **Risky sign-ins** regularly.
- Query the sign-in log for one user with Microsoft Graph PowerShell. `-Filter` limits the result to that account, `-Top 20` returns the 20 most recent events, and the selected columns show when, from which address, to which app and with what outcome:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'avery.chen@contoso.com'" -Top 20 |
    Select-Object CreatedDateTime, IPAddress, AppDisplayName, Status
```

- For a confirmed compromise: reset the password, revoke sessions, check for forwarding rules and review the apps touched.

### Common mistakes

- Setting a block action on medium risk, so legitimate users are locked out constantly with no self-service way back.
- Dismissing risk without looking at it.
- Resetting a password but leaving existing sessions and tokens active.
- Ignoring the alert because "MFA is on", when an attacker may have tricked a user into approving it.

### Key ideas

- Sign-in risk belongs to one sign-in; user risk belongs to the account.
- Risk is low, medium or high, from detections such as anonymous networks, impossible travel and leaked credentials.
- Respond with Conditional Access: MFA for medium or high sign-in risk, a password change for high user risk.
- Self-remediation needs a registered MFA method and, in hybrid setups, password writeback.
- After a real compromise, reset the password and revoke sessions and check mailbox rules.
- Risk-based policies need Entra ID P2.

### Key terms

- **Sign-in risk**: the likelihood a given sign-in was not by the account owner.
- **User risk**: the likelihood the account is compromised.
- **Identity Protection**: the Entra feature that detects and scores risk.
- **Impossible travel**: sign-ins from places too far apart to travel between in the time elapsed.
- **Refresh token**: a long-lived credential that keeps a session going without a password.
- **Revoke sessions**: invalidate a user's refresh tokens so they must sign in again.

## Lesson 5: Emergency access accounts

Every control in this module can fail in a way that locks out the people who run it. A Conditional Access policy with a mistake can demand something nobody has, and an outage of the MFA service can stop every administrator from completing a sign-in. Emergency access accounts, often called break-glass accounts, are the way back in. This lesson explains how to build them, how to protect them without making them useless, and how to test them.

### The problem they solve

Picture Contoso on a Monday morning. Over the weekend someone changed a Conditional Access policy to "require a compliant device" for all users, and forgot that every administrator's laptop was not yet enrolled. Now no administrator can sign in, and the only people who can fix the policy are administrators. Without a way around, the company has to open a support case with Microsoft and wait. An emergency account exists so that one person can sign in, undo the mistake and carry on.

### How to build them

Create **at least two** accounts. One account is a single point of failure: if its password is lost or its key breaks, you are back to waiting for Microsoft. Two let you store the credentials in different places and test one without risking the other.

Make them **cloud-only**, on the tenant's `onmicrosoft.com` domain, and not synchronised from on-premises Active Directory. Imagine Contoso signs in through a federated identity provider and that provider goes down. Every normal account stops working, and an emergency account that also relied on it would stop working at the same moment. A cloud-only account depends on nothing except Entra ID itself.

Do not tie the accounts to a person. If an account is named after an employee, holds that employee's phone number or sits in their pocket, then a resignation or a lost phone breaks your last resort. Give them neutral names and keep any recovery detail in the runbook, not in one head.

Give each account the **Global Administrator** role as a permanent, active assignment. This is the one place where you deliberately avoid PIM's eligible assignments, because activating an eligible role needs a working sign-in, and the whole point is to work when sign-in is broken. Finally, give each a very long, random password. Split it between two or more trusted people, so nobody can use the account alone, and store each part offline, for example in a safe. Nobody uses these accounts day to day: every use is an event.

### The MFA question

Microsoft now enforces MFA for sign-ins to administration portals such as the Azure portal and the Entra admin centre, so a break-glass account with only a password may not get in. Microsoft recommends giving these accounts a **phishing-resistant** method, such as a FIDO2 security key or a passkey, stored securely, and a method that differs from the one your everyday administrators use, so that a failure in one service does not block both your normal and your emergency sign-in. Certificate-based authentication is the alternative if you already run a public key infrastructure. Check the current Microsoft guidance before you finalise your design, because this area has been changing.

Many organisations exclude emergency accounts from the Conditional Access policies that could block them, so that a mistaken policy cannot lock out the account meant to repair it. If you do, you accept a risk: an attacker who learns the password meets fewer checks than on any other account. You must pay for that risk with **monitoring**, and with a password that is long enough to be impractical to guess.

### What goes wrong without them

The failure is rarely dramatic. A policy edited in a hurry, an expired certificate on the federated sign-in service, a regional outage of the MFA provider or the departure of the only administrator who knew a recovery step all produce the same result: people who should be able to fix the problem cannot sign in. Microsoft support can help, but only after you have proved who you are, which takes time you do not have during an outage. Two well-kept emergency accounts turn that day from a crisis into a short, documented procedure.

### Monitoring and testing

Because the accounts are powerful and exempt from some controls, any sign-in to them should be a surprise, so set up an alert. Microsoft's guidance is to alert on every sign-in and to review each use afterwards: was it a planned test, a real emergency or misuse? You send the Entra **sign-in logs** to a Log Analytics workspace in Azure Monitor and create an alert rule that fires when either account signs in. An alert that reaches the security team within minutes is what makes the exclusion safe.

Then **test** the accounts on a schedule: Microsoft says at least every 90 days, and after staff changes. Sign in, confirm each password and method still works, confirm the alert fired, and rotate the password afterwards. An untested break-glass account tends to fail on exactly the day it is needed, because the stored password is wrong or the security key was lost.

### In practice

- Name them so nobody mistakes them for normal users, for example `emergency-admin-01@contoso.onmicrosoft.com`.
- Put the accounts in a group such as `CA-Exclude-Emergency` and exclude that group from each Conditional Access policy, so a new policy needs one exclusion rather than two.
- Write a short runbook: where the credentials are kept, who may use them, how to test and how to rotate the passwords afterwards.
- Check which groups each policy excludes. The calculated column joins the group ids from the policy's exclusion condition, so you can confirm the break-glass group appears everywhere you intend:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgIdentityConditionalAccessPolicy |
    Select-Object DisplayName, @{n="ExcludedGroups";e={$_.Conditions.Users.ExcludeGroups -join ", "}}
```

### Common mistakes

- Creating only one account, or accounts that depend on a single phone or person.
- Excluding them from policies but never monitoring them, so abuse goes unnoticed.
- Using a break-glass account for routine admin work.
- Never testing, then finding the stored password is wrong during a real outage.

### Key ideas

- Emergency accounts are the way back in when policies or MFA lock administrators out.
- Build at least two, cloud-only, not tied to a person, with a permanent Global Administrator assignment.
- Protect them with a phishing-resistant method that differs from your everyday administrators', and keep credentials in secure, separate locations.
- An exclusion from Conditional Access is acceptable only with monitoring and an alert on every sign-in.
- Test them on a schedule and keep a runbook.

### Key terms

- **Emergency access account**: a protected cloud-only Global Administrator used only when normal admin access fails.
- **Break-glass**: a common name for such an account.
- **Exclusion group**: a group excluded from Conditional Access policies.
- **Log Analytics workspace**: the Azure Monitor store where sign-in logs can be queried and alerted on.
- **Alert rule**: an automatic notification when a defined event, such as an emergency sign-in, occurs.
