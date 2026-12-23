# Module 17: Identity Governance and Sign-In Monitoring

Setting up identities is only half the job. You also have to watch how they are used and keep access tidy over time. This module covers reading Microsoft Entra sign-in and audit logs, how Identity Protection flags risky users and sign-ins, how access packages and entitlement management hand out access in a controlled way, how access reviews remove access that is no longer needed, and how to work through a suspicious sign-in alert. Examples use Microsoft Entra ID, with the AWS equivalent named where it helps.

## Lesson 1: Reading sign-in and audit logs

On Monday morning the finance director at Contoso, Dana Okafor, tells the help desk that she cannot get into her mailbox. On Tuesday the security lead asks who added a new administrator to the tenant last week. Neither question can be answered by guessing, and neither can be answered by asking Dana to try again. Both are answered by the logs that Microsoft Entra ID keeps about every sign-in and every change. Logs answer two questions: who signed in, and who changed what. By the end of this lesson you should be able to find a specific sign-in, read why it failed, find a directory change and its author, and know how long the evidence will last.

### Two kinds of log, two kinds of question

Entra ID keeps two main records. **Sign-in logs** record each attempt to authenticate: which user, which application, when, from which IP address and rough location, on which device, whether it succeeded, and which Conditional Access policies were applied (Module 13). They answer "who got in, from where, and what happened?"

**Audit logs** record changes made to the directory itself: a user created or deleted, a role assigned, a group membership changed, a policy edited. Each entry says what was done, to what, by whom and when. They answer "who changed this?" Dana's problem lives in the sign-in log. The security lead's question lives in the audit log. Many investigations need both, because a sign-in tells you someone arrived, and the audit log tells you what they did once inside.

### The kinds of sign-in

Not all sign-ins are a person typing a password. Entra separates them into four kinds, and the portal shows each on its own tab. **Interactive** sign-ins are the ones where the user supplied something: a password, an MFA approval, a fingerprint. **Non-interactive** sign-ins happen when a program signs in on the user's behalf using a token it already holds, such as a refresh token that keeps Outlook connected all day. **Service principal** sign-ins and **managed identity** sign-ins are applications and Azure resources signing in as themselves (Module 14).

This split matters in an investigation. An attacker who has stolen a token may never trigger an interactive sign-in at all, so looking only at the first tab can make a compromised account look quiet.

### Reading a result

Every sign-in has a status. Success is error code `0`. Failures carry numeric codes that tell you why. The ones you will meet most often are `50126`, a wrong username or password, `50074`, where strong authentication was required and the user did not pass the MFA challenge, `50076`, where a policy or a change such as a new location means the user must complete MFA before getting in, and `53003`, where access was blocked by Conditional Access. Open the row in the portal, and the Conditional Access tab lists each policy that was evaluated and whether it passed or blocked. For Dana, the row for Monday shows `53003` and a policy named "Block sign-ins from outside approved countries": she had tried to sign in from her phone while on holiday abroad. The failure was the policy working as designed, which is different from a broken account.

Most failures are not attacks. Typos, expired passwords and old saved passwords on phones produce a steady background of `50126`. A pattern is what matters: the same code across many different users from one address suggests password spraying, which Module 13 described.

### How long the logs last

Logs do not live forever. The retention period depends on the license: Entra ID Free keeps sign-in and audit data for seven days, and Entra ID P1 or P2 keeps it for 30 days. Check Microsoft Learn for the current limits, because they can change. That is a short window. If Tuesday's question is about something that happened six weeks ago, the evidence is already gone unless you planned ahead.

To keep logs longer, and to search them with queries, send them to a **Log Analytics workspace** by creating **diagnostic settings** in Entra. They then appear in tables such as `SigninLogs` and `AuditLogs`, and you query them with **KQL**, the Kusto Query Language. Setting this up before an incident is one of the cheapest and most valuable pieces of preparation a cloud administrator can do.

To read the logs at all you need a role such as Reports Reader, Security Reader or Global Reader. These can read but not change anything, so use one of them rather than a standing admin role.

AWS keeps the equivalent in **CloudTrail**, which records API calls and console sign-ins (the `ConsoleLogin` event) and is the main place to look for who did what.

### In practice

- Open the Entra admin center, then Entra ID, Monitoring & health, then Sign-in logs. Filter by user, date and status, and open a row to see the details and the Conditional Access tab.
- Query sign-ins with Microsoft Graph PowerShell. This returns the last 20 sign-ins for Dana with the app, IP address, country and result code:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All","Directory.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'dana@contoso.com'" -Top 20 |
    Select-Object CreatedDateTime, AppDisplayName, IPAddress,
        @{n='Country';e={$_.Location.CountryOrRegion}},
        @{n='Status';e={$_.Status.ErrorCode}}
```

- Find who recently changed role assignments, which answers the security lead's question. Each row names the activity, the result and the person who did it:

```powershell
Get-MgAuditLogDirectoryAudit -Filter "category eq 'RoleManagement'" -Top 20 |
    Select-Object ActivityDateTime, ActivityDisplayName, Result,
        @{n='By';e={$_.InitiatedBy.User.UserPrincipalName}}
```

- The same sign-in question in KQL, in a Log Analytics workspace:

```kusto
SigninLogs
| where TimeGenerated > ago(24h) and UserPrincipalName == "dana@contoso.com"
| project TimeGenerated, AppDisplayName, IPAddress, Location, ResultType
| order by TimeGenerated desc
```

### Common mistakes

- Looking only at interactive sign-ins and missing activity that happens through tokens in the non-interactive log.
- Needing a log from last month and finding it was already deleted because nobody set up export.
- Treating every failed sign-in as an attack. Most are typos and expired passwords.
- Reading the logs with an admin role you hold standing, instead of a read-only role.

### Key ideas

- Sign-in logs record authentication attempts, and audit logs record changes to the directory.
- Entra separates interactive, non-interactive, service principal and managed identity sign-ins.
- Error code `0` is success. `50126`, `50074`, `50076` and `53003` are the common failures.
- Built-in retention is short, 7 days on Free and 30 on P1 or P2, so export to Log Analytics for longer history and KQL queries.
- Reading logs needs only a read-only role. On AWS, CloudTrail plays this part.

### Key terms

- **Sign-in log**: a record of each attempt to authenticate.
- **Audit log**: a record of changes made in the directory.
- **Diagnostic settings**: the setting that streams Entra logs to a workspace, storage or event hub.
- **Log Analytics / KQL**: the Azure log store and its query language.
- **CloudTrail**: the AWS service that records account activity.

## Lesson 2: Risky users and risky sign-ins

Contoso has about 400 staff, and each signs in many times a day, so the sign-in log holds tens of thousands of rows every week. Nobody can read that, and nobody should have to. Microsoft Entra ID Protection reads it for you. It scores sign-ins and users for risk, so that the security lead can start with the dozen worrying ones instead of the thousands of ordinary ones. By the end of this lesson you should know what a risk detection is, the difference between a risky sign-in and a risky user, what the risk levels mean, and how to act on a flag without panicking or ignoring it.

### Two things that get scored

A **risky sign-in** is one attempt that looks as if it was not made by the real account owner. A **risky user** is an account that is more likely to be compromised, based on everything detected about it, now and in the past. The difference matters. Dana's account can have one odd sign-in from an airport network that was entirely her. That sign-in was risky for a moment. If instead her password turns up in a list of stolen credentials, the user is risky and stays at risk until someone fixes it, whichever sign-in she makes next.

Both are scored **low, medium or high**. Identity Protection requires Microsoft Entra ID P2 licensing for the full feature set, so check the current licensing page before promising it.

### Where risk comes from

Each score is built from **risk detections**, individual signals that something is off. The common ones are easy to picture. **Atypical travel** fires when two sign-ins come from places too far apart for the time between them, such as Chicago at 09:00 and another continent at 09:40. **Anonymous IP address** fires when the sign-in comes through an anonymising network such as Tor. **Unfamiliar sign-in properties** fire when the location, device or network is new for this user. **Leaked credentials** fire when Microsoft finds the user's credentials in a breach dump. **Password spray** fires when Microsoft sees a spray pattern and an attacker has successfully guessed a user's password, so it signals a correct password, not just failed attempts.

Some detections are **real-time**, calculated as the sign-in happens, and some are **offline**, calculated afterwards. A risk flag can therefore appear minutes or hours after the sign-in it concerns, so a quiet screen at 09:45 does not prove the morning was safe.

### Flags are evidence, not verdicts

Not every flag means an attack. People travel, use a VPN, change phones and sign in from a coffee shop. If you treat every flag as an incident you will lose hours to false alarms and people will stop trusting the system. If you dismiss them all you will miss the real one. The right habit is to look at the detection, check the user's recent sign-ins for context, and, where it is not clear, ask the user through a channel you trust. Lesson 5 turns this into a method.

Administrators teach the system by what they do with a flag. **Confirm compromised** marks the user as confirmed compromised and tells Entra the account is under attacker control. **Confirm safe** or dismissing the risk tells it the sign-in was genuine. A user who resets their own password through self-service can also bring their user risk down.

### A worked example of reading one flag

Suppose the Risky users list shows Marcus Bell at medium risk. Opening him, the detail pane lists one detection: unfamiliar sign-in properties, yesterday at 19:12, from a mobile network in a city he has not signed in from before. Marcus's recent sign-ins show the same phone, the same app and a successful MFA prompt that used number matching. Everything except the city is ordinary, and the city is a place Marcus's manager says he visited that evening. The sensible decision is to dismiss the risk and note why. Compare Priya, whose list shows a leaked credentials detection: the cause is outside Contoso's control, the password is in a criminal's hands whether or not anyone has used it yet, and the right action is to force a password change at once. Same tool, two flags, two very different responses, and the difference was in what the evidence said.

### Letting policy act on the score

You do not have to respond to every flag by hand. **Risk-based Conditional Access** acts on the score automatically. A common pair of policies requires MFA when sign-in risk is medium or higher, and requires a secure password change when user risk is high. Module 13 explained how Conditional Access policies are built. Risk is simply one more condition. These policies only work if blocked users can recover on their own, so they need to be registered for MFA first, because the secure password change asks for MFA before it lets the user choose a new password. Without that, the policy blocks them and sends them all to the help desk. (Self-service password reset is a separate recovery flow that also clears user risk.)

AWS has no single equivalent. **Amazon GuardDuty** detects suspicious activity such as unusual API calls and credential use, and CloudTrail holds the evidence you then read.

### In practice

- Open the Entra admin center, then Protection, then Identity Protection, then Risky users, and sort by risk level. Select a user to see their risk detections and recent sign-ins.
- List the high-risk users from PowerShell. The output shows each account, its risk level and state, and when it last changed:

```powershell
Connect-MgGraph -Scopes "IdentityRiskyUser.Read.All"
Get-MgRiskyUser -Filter "riskLevel eq 'high'" |
    Select-Object UserPrincipalName, RiskLevel, RiskState, RiskLastUpdatedDateTime
```

- A finance user shows an atypical travel detection: a sign-in from the office in Chicago at 09:00 and one from another continent at 09:40. Two sign-ins that far apart in forty minutes cannot both be the same person without a VPN, so you check the device and IP before deciding.

### Common mistakes

- Dismissing a risky user without checking, so a real compromise stays open.
- Treating a low risk flag as an incident, and wasting hours.
- Relying on risk-based policy without a way for blocked users to recover (MFA registration, so they can pass the MFA step of a secure password change).
- Not checking what the account did after the suspicious sign-in.

### Key ideas

- A risky sign-in is one suspicious attempt. A risky user is an account that may already be compromised.
- Risk is low, medium or high, built from detections such as atypical travel, anonymous IPs, leaked credentials and password spray.
- Some detections arrive after the sign-in, so risk can appear late.
- A flag is evidence to examine, not proof, so check context and ask the user.
- Risk-based Conditional Access can act automatically, provided users can recover themselves.

### Key terms

- **Identity Protection**: the Entra feature that detects and scores identity risk.
- **Risk detection**: one signal that suggests something is wrong.
- **Risky user / risky sign-in**: an account or sign-in with a raised risk level.
- **Atypical travel**: sign-ins from places a person could not reach in the time between them.
- **Confirm compromised**: telling the system the account is under attacker control.

## Lesson 3: Access packages and entitlement management

A marketing contractor, Jo Reyes, is starting at Contoso for three months. She needs to be in the Marketing Team group, to use the social media scheduling application, and to open one shared SharePoint site. Today the process is an email to the help desk, a technician who adds her to each thing by hand, and a promise to remove her in three months that nobody writes down. This does not scale, and it leaves no record of who approved what. Entitlement management is the Entra feature that replaces it with bundled, approved and time-limited access. By the end of this lesson you should be able to describe how an access package is built and what happens when someone requests one.

### The problem with ad hoc requests

Giving access one item at a time has three weaknesses. It is slow, because each request waits for an administrator. It is inconsistent, because two technicians may give two contractors different bundles for the same job. And it never ends: nothing removes the access later, which is how role creep (Module 15) and forgotten guests accumulate. Entitlement management attacks all three by defining the bundle once, putting rules around who may ask for it and for how long, and removing the access automatically when the time runs out.

Entitlement management is part of **Microsoft Entra ID Governance**, so check the current licensing page before you plan it.

### How an access package is built

An **access package** is a bundle of resources that a person needs together for a job or project: memberships in groups, roles in applications and SharePoint sites. For Jo, the package "Marketing contractor" holds the Marketing Team group, the scheduling application role and the shared site.

Packages live in a **catalog**, a container that lists the resources available and who may manage them. A catalog can belong to a department, so the marketing manager can build and maintain marketing packages without being an Entra administrator.

Each package then has one or more **policies**. A policy answers four questions. Who may request it: people inside the company, members of a certain group, or people from a partner organization. Whether approval is needed, and from whom, such as the requester's manager. Whether the requester must give a reason. And how long access lasts, for example 90 days, with an option to extend it by request.

### What happens when someone asks

Jo receives a link to the **My Access** portal. She signs in, finds the "Marketing contractor" package, and requests it with a short justification. The request goes to the approver named in the policy, Jo's sponsor in marketing. When the sponsor approves, Entra adds Jo to the group, gives her the application role and grants the site access, all in one step. If Jo is from a partner organization and not yet in the tenant, Entra can create her as a guest user at this point.

When the 90 days end, the assignments are removed automatically, and if she was invited as a guest and has no other access, her guest account can be removed too. Nobody has to remember. Every step, the request, the approval, the justification and the expiry, is recorded, so an auditor's question "who got access to the finance site and why?" has a direct answer.

### Guests, expiry and extensions

External users deserve a note of their own. When a partner's contractor requests a package, Entra can invite them as a guest, and the package's policy decides what happens at the end. Common choices are to remove the guest from the tenant a number of days after their last package expires, or to let them ask for an extension, with the approver deciding. The extension request is useful because it forces a fresh decision: someone has to say again that the person still needs access, instead of access drifting on unnoticed.

### Keeping packages useful

A package is only as good as its design. A package that bundles "everything Finance uses" hands out far more than any single person needs and defeats least privilege. A package that never expires is just another permanent grant with extra steps. Entitlement management also adds overhead, so it is a poor fit for three fixed accounts that a plain group would serve perfectly well. Use it when people come and go, when access should be time-limited, or when external users are involved.

AWS covers parts of this with **IAM Identity Center** permission sets and assignments. Approval flows are usually built with ticketing tools or custom automation, since AWS has no built-in access package catalogue.

### In practice

- Contoso's marketing manager builds one access package, "Marketing contractor", with a policy that allows requests from partner staff, requires manager approval and expires after 90 days.
- The contractor requests it through the My Access portal and waits for approval. When the 90 days end, the access disappears.
- List the access packages in the tenant. The output gives each package's name and ID:

```powershell
Connect-MgGraph -Scopes "EntitlementManagement.Read.All"
Get-MgEntitlementManagementAccessPackage | Select-Object DisplayName, Id
```

### Common mistakes

- Making packages too wide ("everything Finance uses"), which defeats least privilege.
- Setting access to never expire, so the package becomes another permanent grant.
- Using entitlement management for a handful of fixed accounts that a plain group would serve.
- Granting a package without a clear approver.

### Key ideas

- Entitlement management bundles access into packages that people request, with approval and an expiry.
- A catalog holds resources and delegates who manages them, and policies set who can request, who approves and how long.
- Access is removed automatically when it expires, and every step is recorded.
- It can bring in external users as guests and clean them up afterward.
- Keep packages narrow, make them expire, and use them where people come and go.

### Key terms

- **Entitlement management**: the Entra feature that governs requested, time-limited access.
- **Access package**: a bundle of groups, apps and sites a person can request together.
- **Catalog**: a container of resources and the people who manage them.
- **Policy**: the rules for who can request, who approves and how long access lasts.
- **My Access**: the portal where users request and see their access.

## Lesson 4: Reviewing access regularly

Access packages remove access when it is due to expire, but plenty of access never goes through a package. It comes from a group someone created years ago, from a guest invited for one meeting, or from a role assigned during an emergency. Even good access goes stale: people change teams, projects end and guests are forgotten. Access reviews ask the right people to confirm access on a schedule. Module 15 introduced them for privileged roles. This lesson applies the same tool to everyday groups, guests and packages, and looks at the evidence a reviewer needs. By the end you should be able to set up a review that people will actually complete.

### What a review asks and who answers

An **access review** asks reviewers to confirm or remove each person's access to a group, an application, an access package or a role. Think of it as an electronic roll call: here is the list of people who can open the Finance Reports site, and for each name the reviewer says "yes, still needed" or "no".

The choice of reviewer decides whether the answers are worth anything. The **resource owner**, the person responsible for the group or site, knows what it is for. A person's **manager** knows what their team members do. A named person or group, such as the security team, works when there is no obvious owner. The users themselves can review, which is called **self-review**, but people rarely volunteer to lose access, so use it only for low-risk access.

### Schedule, deadline and defaults

A review can be one-off or recurring, for example every quarter, and it has a deadline, the number of days reviewers have to answer. When it ends, the results can be **applied automatically**, so that anyone denied is removed from the group or package.

The decision that causes most trouble in practice is what happens when a reviewer does not respond. If the default is to keep access, an ignored review changes nothing and the whole exercise is theatre. For sensitive access, set the default to remove access, so silence cannot keep access alive. Pair that with a reminder before the deadline and a clear explanation to reviewers of what happens if they do nothing.

### Giving reviewers something to go on

A reviewer who sees only a list of names will approve all of them, because refusing needs a reason, and a name alone gives none. Entra can supply the reason. It shows **recommendations** based on sign-in activity, such as flagging a user who has not signed in for 30 days, so the reviewer sees "last sign-in 94 days ago" beside a name and can act. You can also require the reviewer to give a short reason for each decision, which slows down click-through approval.

### What the reviewer actually does

To see the whole flow, follow Fatima, who owns the Finance Reports group. She receives an email saying a review is waiting, and opens it from the My Access portal. She sees eleven guest accounts, each with a name, the organization it comes from, the date it was added and the last sign-in date. Seven signed in last week, and she approves them in a batch. Three have not signed in for over 90 days and the recommendation says Deny. She knows one project ended in the autumn, so she denies two of them with the reason "project closed". The third is a consultant who is only needed at year end, so she approves and writes that in her reason. She submits, and the review is done in about three minutes, because the information she needed was in front of her.

### Where reviews pay off

Typical targets are **guest users**, who often remain long after a collaboration ends, members of sensitive groups, privileged roles (see Module 15) and access packages. Reviews also provide **evidence** for auditors. Recertification is the term they use: proof that access is checked regularly by someone responsible, with a record of what was decided.

Access reviews require a Microsoft Entra ID Governance or Entra Suite license, so check the licensing page. In AWS, tools such as **IAM Access Analyzer** and the IAM **last accessed** information help find unused permissions, and the review itself is run through your own process.

Start small. A first review applied automatically to a large group, with no warning to reviewers, can remove access people need. Run it on a small group with auto-apply off, read the results, adjust the reviewers and the wording, and then widen it.

### In practice

- Create a quarterly review in the Entra admin center under ID Governance, then Access Reviews. Choose Teams and Groups, scope it to guest users in the "Finance Reports" group, set the group owner as reviewer, and turn on auto-apply with "Remove access" if nobody responds.
- Get a quick view of stale guests by checking last sign-in. The output lists each guest and when they last signed in, which helps you judge whether a review is overdue:

```powershell
Connect-MgGraph -Scopes "User.Read.All","AuditLog.Read.All"
Get-MgUser -Filter "userType eq 'Guest'" -Property DisplayName,UserPrincipalName,SignInActivity -All |
    Select-Object DisplayName, UserPrincipalName,
        @{n='LastSignIn';e={$_.SignInActivity.LastSignInDateTime}}
```

The `SignInActivity` property needs Microsoft Entra ID P1 or higher. `LastSignInDateTime` covers interactive sign-ins only. `LastSuccessfulSignInDateTime` also counts non-interactive ones, so check both before calling a guest stale.

### Common mistakes

- Picking reviewers who do not know the person and click Approve on everything.
- Setting "no response" to keep access, so ignored reviews do nothing.
- Reviewing only once at launch and never again.
- Auto-applying a first review without trying it on a small group.

### Key ideas

- An access review asks reviewers to confirm or remove each person's access to a group, app, package or role.
- Owners and managers are better reviewers than the users themselves.
- The default for no response decides whether silence removes or keeps access.
- Recommendations from sign-in activity give reviewers a reason to deny.
- Pilot a review on a small group before applying it widely.

### Key terms

- **Access review**: a scheduled check that people still need their access.
- **Reviewer**: the person who decides whether access continues.
- **Auto-apply**: removing denied access at the end of a review automatically.
- **Recertification**: confirming access is still needed, the term auditors use.

## Lesson 5: Investigating a suspicious sign-in

At 09:40 an alert tells the security lead that Dana Okafor, the finance director, signed in to Microsoft 365 from another country. Dana is in the Chicago office. The alert is a prompt to investigate, not a conclusion, and the next hour can go badly in two directions. If the security lead locks a real user out of payroll on payday on a hunch, that has a cost. If they close the alert as noise and Dana's account is in an attacker's hands, the cost is far higher. This lesson puts the tools of the module together into one method that avoids both mistakes. By the end you should be able to work an alert from first report to written decision.

### Work in a fixed order

Under pressure it is easy to jump to the dramatic step, such as resetting the password, before you know whether anything is wrong. A fixed order keeps you calm and makes sure nothing is skipped, and each step narrows the question for the next one. The order below is a habit more than a rule, and you will work through it faster each time. First, what was reported: which user, which sign-in, which detection. Second, what the logs show about that sign-in. Third, what is normal for this user. Fourth, what the account did afterwards. Fifth, the decision.

### Compare to the baseline

A single odd fact is weak evidence. A new country alone could be a holiday, or a VPN. So build a **baseline**: what the user's sign-ins normally look like over the last few weeks, covering their usual countries, IP ranges, devices and applications. Then compare. A new country with a known device and a familiar app is probably Dana on holiday. A new country, a new Linux device, an unusual application and a pattern of failed MFA followed by a pass is a very different picture, and strong evidence of an attacker.

Next, check the result of the sign-in. A failed or blocked sign-in means the attacker did not get in, which is a much smaller incident than a success. A success where MFA was satisfied from an unknown device is more serious, since it means either the user approved a prompt or the attacker got past it.

### Check what happened afterwards

An attacker who gets in usually does something. The audit log shows what. Look for newly registered MFA methods, which let the attacker keep access after a password reset, for inbox rules that hide or forward mail, for consent given to new applications, for role changes and for password resets. A suspicious sign-in with no follow-up actions is less alarming than one followed by a new authenticator and a forwarding rule.

Then ask the user. A short, careful message through a channel you trust, such as a phone call to a known number, rather than a reply to the email thread in question, settles many cases: "Were you travelling on Tuesday morning?" Dana's answer, plus the evidence, gives you the decision.

### What the numbers in a sign-in row tell you

Two details in the log are worth reading carefully. The **IP address** and its location are an estimate, and mobile networks and VPNs can place a person hundreds of miles from where they are, so use location as a clue and never as proof. The **application** column tells you what was reached: a sign-in to the Azure portal at 3 a.m. by a finance user who never uses Azure is stranger than one to Outlook. Finally, the **authentication details** show which method completed the sign-in. A push approval with number matching from a known phone has a different meaning from a text message code from an unknown device, even when both say "success".

### Contain first, then clean up

If the account is compromised, stop the attacker first and tidy later. Reset the password. **Revoke the user's sign-in sessions**, which invalidates the user's refresh tokens and browser session cookies so the attacker cannot quietly get new access tokens. This step is easy to forget, and without it a stolen refresh token can keep working even after the password has changed. Be aware of the limit: an access token the attacker already holds usually lasts about an hour (the default) and keeps working until it expires, unless the application supports continuous access evaluation. Check the user's registered authentication methods and remove any the user does not recognise, so the attacker cannot sign back in. Review what the account did, then report the incident as your process requires. In Identity Protection, mark the user confirmed compromised so risk-based policies treat them accordingly.

If the sign-in was genuine, mark it safe and note why. If the same pattern keeps recurring, perhaps a user who travels every month, consider a named location in Conditional Access instead of repeating the investigation.

### Leave a record

Whatever the outcome, always write an **incident note**: the evidence, the decision and the actions. Keep it short and factual, with times, account names and the commands you ran, so that someone who was not there can follow what you did without asking you. The next person on call who sees an alert for Dana, or the auditor who asks what you did, can read it and see why. Without a note, the same alert is investigated from scratch next month.

### In practice

- Find the alert in Identity Protection, then open the user's sign-ins and compare the flagged one with the previous two weeks. This command lists Dana's sign-ins since 1 December in time order, with country, device, app and result:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All","Directory.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'dana@contoso.com' and createdDateTime ge 2026-12-01T00:00:00Z" -All |
    Sort-Object CreatedDateTime |
    Select-Object CreatedDateTime, IPAddress,
        @{n='Country';e={$_.Location.CountryOrRegion}},
        @{n='Device';e={$_.DeviceDetail.OperatingSystem}}, AppDisplayName,
        @{n='Result';e={$_.Status.ErrorCode}}
```

- If the case is a compromise, contain it. The first command invalidates her refresh tokens and session cookies. The second lists her registered methods so you can remove any she does not recognise:

```powershell
Connect-MgGraph -Scopes "User.RevokeSessions.All","UserAuthenticationMethod.Read.All"
# Invalidate refresh tokens and session cookies
Revoke-MgUserSignInSession -UserId dana@contoso.com
# Check which authentication methods are registered
Get-MgUserAuthenticationMethod -UserId dana@contoso.com
```

- Then require a password reset, remove unknown MFA methods and review the user's audit trail.
- Incident note example: "Flagged sign-in 09:40 UTC from a new country, new Linux device, successful with MFA push. User confirmed they were in Chicago and did not approve. Password reset, sessions revoked, unknown authenticator removed, no inbox rules or role changes found. Marked confirmed compromised."

### Common mistakes

- Resetting the password but forgetting to revoke sessions, so a stolen refresh token keeps working.
- Leaving an attacker's registered MFA method in place so they can sign back in.
- Closing the alert as "false positive" without asking the user.
- Skipping the audit log, and so missing inbox rules or app consents created during the incident.
- Writing no note, so the same alert is investigated from scratch next month.

### Key ideas

- Work in order: what was reported, what the logs show, what is normal, what the account did, then the decision.
- Compare against a baseline. One odd fact is weak, and several together are strong.
- Check the audit log for new MFA methods, inbox rules, app consents and role changes.
- If compromised, contain first: reset the password, revoke sessions and remove unknown MFA methods.
- Record the evidence and decision in an incident note.

### Key terms

- **Baseline**: what normal sign-in activity looks like for a user.
- **Session revocation**: invalidating a user's existing tokens so they must sign in again.
- **Containment**: stopping an incident from spreading before cleaning up.
- **Incident note**: the written record of evidence, decision and actions.
