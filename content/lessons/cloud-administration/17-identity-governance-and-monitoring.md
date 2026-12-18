# Module 17: Identity Governance and Sign-In Monitoring

Setting up identities is only half the job. You also have to watch how they are used and keep access tidy over time. This module covers reading Microsoft Entra sign-in and audit logs, how Identity Protection flags risky users and sign-ins, how access packages and entitlement management hand out access in a controlled way, how access reviews remove access that is no longer needed, and how to work through a suspicious sign-in alert. Examples use Microsoft Entra ID, with the AWS equivalent named where it helps.

## Lesson 1: Reading sign-in and audit logs

Logs answer two questions: who signed in, and who changed what. You need both to investigate anything.

### Key ideas
- **Sign-in logs** record each attempt to sign in: the user, the app, the time, the IP address and location, the device, the result, and which Conditional Access policies applied.
- Entra has several sign-in log types: **interactive** (the user typed a password or approved MFA), **non-interactive** (a client signing in on the user's behalf, such as a refresh token), **service principal** and **managed identity** sign-ins.
- **Audit logs** record changes to the directory: users created or deleted, roles assigned, groups changed, policies edited. They show who made the change and when.
- Every sign-in has a **status**. Success is error code `0`. Common failures include `50126` (wrong username or password), `50076` or `50074` (MFA required or not completed) and `53003` (blocked by Conditional Access).
- Log **retention** is limited and depends on the license. Free tenants keep sign-in and audit logs for seven days, and Entra ID P1 or P2 tenants for 30. Check the current Microsoft Learn page for the exact limits.
- For longer retention and for searching with queries, send logs to a **Log Analytics workspace** with **diagnostic settings**. They then appear in tables such as `SigninLogs` and `AuditLogs`, queried with **KQL**.
- To read the logs you need a role such as Reports Reader, Security Reader or Global Reader. Reading is separate from changing.
- In AWS, **CloudTrail** records API calls and console sign-ins (the `ConsoleLogin` event), and is the main place to look for who did what.

### In practice
- Open the Entra admin center, then Identity, Monitoring & health, then Sign-in logs. Filter by user, date and status, and open a row to see its details and the Conditional Access tab.
- Query sign-ins with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All","Directory.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'dana@contoso.com'" -Top 20 |
    Select-Object CreatedDateTime, AppDisplayName, IPAddress,
        @{n='Country';e={$_.Location.CountryOrRegion}},
        @{n='Status';e={$_.Status.ErrorCode}}
```

- Find who recently changed role assignments:

```powershell
Get-MgAuditLogDirectoryAudit -Filter "category eq 'RoleManagement'" -Top 20 |
    Select-Object ActivityDateTime, ActivityDisplayName, Result,
        @{n='By';e={$_.InitiatedBy.User.UserPrincipalName}}
```

- The same question in KQL, in a Log Analytics workspace:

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

### Key terms
- **Sign-in log**: a record of each attempt to authenticate.
- **Audit log**: a record of changes made in the directory.
- **Diagnostic settings**: the setting that streams Entra logs to a workspace, storage or event hub.
- **Log Analytics / KQL**: the Azure log store and its query language.
- **CloudTrail**: the AWS service that records account activity.

## Lesson 2: Risky users and risky sign-ins

You cannot read every log line. Microsoft Entra ID Protection scores sign-ins and users for risk so you can start with the worrying ones.

### Key ideas
- A **risky sign-in** is a single sign-in that looks like it was not made by the real owner. A **risky user** is an account that has a higher chance of being compromised, based on current and past detections.
- Risk is shown as **low, medium or high**. ID Protection needs Entra ID P2 licensing for the full feature set.
- **Risk detections** include **atypical travel** (two sign-ins from places too far apart for the time between them), **anonymous IP address** (such as Tor), **unfamiliar sign-in properties**, **leaked credentials** found in a breach dump and **password spray** activity.
- Some detections are **real-time** and some are **offline**, calculated afterwards, so a risky flag can appear some time after the sign-in.
- Not every flag means an attack. A user who travels, uses a VPN or changes phones can trigger one. Confirm with the person before assuming the worst.
- **Risk-based Conditional Access** acts on the score automatically: for example, require MFA for medium sign-in risk, and require a password change for high user risk (see Module 13).
- Admins can **confirm compromised**, which raises the user to high risk, or **confirm safe** or dismiss, which teaches the system. A password reset by the user can also lower user risk.
- AWS has no single equivalent. **Amazon GuardDuty** detects suspicious activity such as unusual API calls and credential use, and CloudTrail holds the evidence.

### In practice
- Open Entra admin center, then Protection, then Identity Protection, then Risky users, and sort by risk level. Select a user to see their risk detections and recent sign-ins.
- List risky users from PowerShell:

```powershell
Connect-MgGraph -Scopes "IdentityRiskyUser.Read.All"
Get-MgRiskyUser -Filter "riskLevel eq 'high'" |
    Select-Object UserPrincipalName, RiskLevel, RiskState, RiskLastUpdatedDateTime
```

- A finance user shows an atypical travel detection: a sign-in from the office in Chicago at 09:00 and one from another continent at 09:40. Two sign-ins that far apart in forty minutes cannot both be the same person without a VPN, so you check device and IP before deciding.

### Common mistakes
- Dismissing a risky user without checking, so a real compromise stays open.
- Treating a low risk flag as an incident, and wasting hours.
- Relying on risk-based policy without a way for blocked users to recover (self-service password reset and MFA registration).
- Not checking what the account did after the suspicious sign-in.

### Key terms
- **Identity Protection**: the Entra feature that detects and scores identity risk.
- **Risk detection**: one signal that suggests something is wrong.
- **Risky user / risky sign-in**: an account or sign-in with a raised risk level.
- **Atypical travel**: sign-ins from places a person could not reach in the time between them.
- **Confirm compromised**: telling the system the account is under attacker control.

## Lesson 3: Access packages and entitlement management

When someone needs access, ad hoc requests to an admin do not scale or leave a record. Entitlement management bundles access and puts rules around it.

### Key ideas
- **Entitlement management** is part of **Microsoft Entra ID Governance**. It lets people request access that is bundled, approved and time-limited. It needs the right license, so check Microsoft's current licensing page.
- An **access package** is a bundle of resources: group memberships, application roles and SharePoint sites that a person needs for a job or project.
- Access packages sit in a **catalog**, which is a collection of resources and the people allowed to manage them.
- Each package has one or more **policies** that say who can request it (internal users, specific groups, or people from partner organizations), whether approval is needed and by whom, and **how long access lasts**.
- When the access expires, the assignments are removed automatically. Nobody has to remember.
- Approval and justification are recorded, so you can show who got access to what and why.
- Entitlement management can bring in **external users**, such as contractors, as guests, and clean them up when their access ends.
- AWS does this with **IAM Identity Center** permission sets and assignments, and approval flows are usually built with ticketing tools or custom automation.

### In practice
- A new marketing contractor needs the Marketing Team group, the social media app and a shared site for three months. The admin builds one access package "Marketing contractor", with a policy that allows requests from partner staff, requires manager approval and expires after 90 days.
- The contractor requests it through the **My Access** portal and waits for approval. When the 90 days end, the access disappears.
- List access packages from PowerShell:

```powershell
Connect-MgGraph -Scopes "EntitlementManagement.Read.All"
Get-MgEntitlementManagementAccessPackage | Select-Object DisplayName, Id
```

### Common mistakes
- Making packages too wide ("everything Finance uses"), which defeats least privilege.
- Setting access to never expire, so the package becomes another permanent grant.
- Using entitlement management for a handful of fixed accounts that a plain group would serve.
- Granting a package without a clear approver.

### Key terms
- **Entitlement management**: the Entra feature that governs requested, time-limited access.
- **Access package**: a bundle of groups, apps and sites a person can request together.
- **Catalog**: a container of resources and the people who manage them.
- **Policy**: the rules for who can request, who approves and how long access lasts.
- **My Access**: the portal where users request and see their access.

## Lesson 4: Reviewing access regularly

Even good access goes stale. People change teams, projects end and guests are forgotten. Access reviews ask the right people to confirm access on a schedule.

### Key ideas
- An **access review** asks reviewers to confirm or remove each person's access to a group, an application, an access package or a role.
- Reviewers can be the **resource owner**, a **manager**, specific people, or the users themselves (**self-review**).
- Reviews can be **one-off or recurring** (for example every quarter) and have a deadline.
- When a review ends, results can be **applied automatically**, removing access that was denied. You can also decide what happens if the reviewer does not respond, for example remove access or leave it unchanged.
- Entra can show **recommendations** based on sign-in activity, such as flagging users who have not signed in for 30 days, to help reviewers decide.
- Typical targets: guest users, members of sensitive groups, privileged roles (see Module 15) and access packages.
- Access reviews need Entra ID Governance or a P2 license, so check the licensing page.
- Reviews also provide **evidence** for auditors that access is checked regularly.
- In AWS, tools such as **IAM Access Analyzer** and the IAM **last accessed** information help find unused permissions, while reviews are run through your own process.

### In practice
- Create a quarterly review in the Entra admin center under Identity governance, then Access reviews: choose Teams + Groups, scope it to guest users in the "Finance Reports" group, set the group owner as reviewer, and turn on auto-apply with "Remove access" if nobody responds.
- Get a quick view of stale guests by checking last sign-in:

```powershell
Connect-MgGraph -Scopes "User.Read.All","AuditLog.Read.All"
Get-MgUser -Filter "userType eq 'Guest'" -Property DisplayName,UserPrincipalName,SignInActivity -All |
    Select-Object DisplayName, UserPrincipalName,
        @{n='LastSignIn';e={$_.SignInActivity.LastSignInDateTime}}
```

The `SignInActivity` property needs Microsoft Entra ID P1 or higher. `LastSignInDateTime` covers interactive sign-ins only; `LastSuccessfulSignInDateTime` also counts non-interactive ones, so check both before calling a guest stale.

### Common mistakes
- Picking reviewers who do not know the person and click Approve on everything.
- Setting "no response" to keep access, so ignored reviews do nothing.
- Reviewing only once at launch and never again.
- Auto-applying a first review without trying it on a small group.

### Key terms
- **Access review**: a scheduled check that people still need their access.
- **Reviewer**: the person who decides whether access continues.
- **Auto-apply**: removing denied access at the end of a review automatically.
- **Recertification**: confirming access is still needed, the term auditors use.

## Lesson 5: Investigating a suspicious sign-in

An alert says the finance director signed in from another country. This lesson puts the tools together into one method.

### Key ideas
- **Stay calm and gather evidence before acting.** Locking a real user out of payroll is costly, and so is leaving an attacker in.
- Work in a fixed order: **what was reported, what the logs show, what is normal for this user, what the account did, then the decision.**
- **Compare to the baseline.** Look at the user's usual countries, IP ranges, devices and apps over the last weeks. A new country alone is weak evidence. A new country, a new device, an unusual app and a failed-then-passed MFA sequence is strong evidence.
- **Check the result.** A blocked or failed sign-in means the attacker did not get in. A success with MFA satisfied from an unknown device is more serious.
- **Check what happened after.** Look in the audit logs for new MFA methods registered, inbox rules, consent to new apps, role changes or password resets.
- **Ask the user.** A short, careful message through a known channel ("Were you travelling on Tuesday?") settles many cases.
- **If compromised, contain first.** Reset the password, revoke sign-in sessions so existing tokens stop working, check and remove any attacker-added MFA methods, and review what the account did. Then report the incident as your process requires.
- **If genuine,** mark the sign-in safe, note why and, if it keeps happening, consider a Conditional Access named location.
- Record the evidence and the decision in an **incident note** so the next person can see why.

### In practice
- Find the alert in Identity Protection, then open the user's sign-ins and compare the flagged one with the previous two weeks:

```powershell
Connect-MgGraph -Scopes "AuditLog.Read.All","Directory.Read.All"
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'dana@contoso.com' and createdDateTime ge 2026-12-01T00:00:00Z" -All |
    Sort-Object CreatedDateTime |
    Select-Object CreatedDateTime, IPAddress,
        @{n='Country';e={$_.Location.CountryOrRegion}},
        @{n='Device';e={$_.DeviceDetail.OperatingSystem}}, AppDisplayName,
        @{n='Result';e={$_.Status.ErrorCode}}
```

- If the case is a compromise, contain it:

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
- Resetting the password but forgetting to revoke sessions, so a stolen token keeps working until it expires.
- Leaving an attacker's registered MFA method in place so they can sign back in.
- Closing the alert as "false positive" without asking the user.
- Skipping the audit log, and so missing inbox rules or app consents created during the incident.
- Writing no note, so the same alert is investigated from scratch next month.

### Key terms
- **Baseline**: what normal sign-in activity looks like for a user.
- **Session revocation**: invalidating a user's existing tokens so they must sign in again.
- **Containment**: stopping an incident from spreading before cleaning up.
- **Incident note**: the written record of evidence, decision and actions.
