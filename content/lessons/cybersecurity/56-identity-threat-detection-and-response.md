# Module 56: Identity Threat Detection and Response for Entra ID and Hybrid

Most attacks on cloud services now start with a stolen identity, not a technical flaw. A sign-in that looks valid, a session token that is replayed from another country, an app that a user was tricked into approving, or a compromised sync server in the data centre can all give an attacker lasting access without malware. This module teaches how to see these attacks in Microsoft Entra ID (formerly Azure AD) and in hybrid environments that connect it to on-premises Active Directory, how to design Conditional Access so it stops them, and how to respond. It takes the defender's view only. Examples use invented names and the documentation address ranges 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24. Product names and portal menus change often, so check Microsoft's current documentation before applying any setting.

## Lesson 1: Entra ID sign-in and audit logs

Imagine you are the analyst at a small firm, Contoso Ltd, and a manager tells you that the finance lead, Pat, may have had her account used by someone else last week. Where do you look? In a cloud service there is no server room to walk into and no console to inspect. Everything you can learn is in the records the service keeps about itself. This lesson teaches you which records Microsoft Entra ID keeps, what is in each, how long they last, and how to query them, so that when a question like this arrives you know where the answer lives. You will be able to tell a sign-in event from a change event, find activity that a quick look would miss, and write a first query.

### Two logs that answer two questions

Entra ID keeps two main logs, and each answers a different question. The **sign-in log** answers "who tried to get in, and what happened?". Every authentication attempt to your tenant, meaning your organisation's own instance of Entra ID, produces an entry. The entry records the user, the application they were signing in to, the IP address and rough location it came from, the device and browser, whether multifactor authentication (MFA) was needed and whether it was completed, which Conditional Access policies were evaluated, and whether the attempt succeeded. Microsoft describes these entries as system generated, so an attacker cannot edit or delete them.

The **audit log** answers a different question: "what changed in the directory, and who changed it?". It records new users, password resets, role assignments, new MFA methods registered on an account, app registrations, consent grants and edits to Conditional Access policies. An attacker who has just signed in usually does something that appears here, because lasting access means changing something.

You need both. Sign-in logs show how someone got in. Audit logs show what they did to stay in. In Pat's case, the sign-in log might show a successful sign-in from an address she has never used, and the audit log might show that a new authentication method was added to her account twenty minutes later. Either entry alone is a lead. Together they are a story.

### The four kinds of sign-in

Not every sign-in involves a person typing something. Entra ID separates sign-ins into four types, and each lands in a different place.

An **interactive** sign-in is one where a person supplies a credential, such as typing a password or approving an MFA prompt. A **non-interactive** sign-in is one where a program signs in on a user's behalf without asking again, typically by presenting a stored **refresh token**, a long-lived credential issued after the first successful sign-in. Your email app quietly renewing its access every hour is a non-interactive sign-in. A **service principal** sign-in is an application authenticating with its own credential, such as a secret or certificate, with no user at all. A **managed identity** sign-in is the same idea for an Azure resource that Azure itself manages the credential for.

This matters for defenders because an attacker who steals a token never types a password, so their activity may show up only in the non-interactive log. If you search only the interactive log, the attacker is invisible while you conclude that everything looks normal. Whenever you investigate a user, check all four types, and treat the non-interactive log as essential.

### Where logs live and how long they last

The portal keeps sign-in and audit data for a limited period, and the length depends on your licence: at the time of checking, Microsoft lists seven days for Entra ID Free and 30 days for P1 and P2. Many teams discover this at the worst time, when a compromise is found weeks after it began and the early evidence has expired. The fix is to send the logs somewhere you control. In the portal, a **diagnostic setting** forwards each log category to a destination such as a **Log Analytics workspace**, an Azure store that you query with the Kusto Query Language (KQL), or to a security information and event management (SIEM) system (module 34). Once there, you choose the retention period to match your policy.

In a Log Analytics workspace the main tables are `SigninLogs` for interactive sign-ins, `AADNonInteractiveUserSignInLogs`, `AADServicePrincipalSignInLogs`, `AADManagedIdentitySignInLogs` and `AuditLogs`. Mailbox activity, such as a new inbox rule, is not in these tables. It is recorded in the Microsoft 365 unified audit log, which is a separate source.

### Reading the fields that matter

A sign-in record has dozens of fields, but a few do most of the work. `UserPrincipalName` is the account's sign-in name, such as pat@contoso.example. `IPAddress` and the location details say where the attempt came from. `AppDisplayName` names the application. `ResultType` is a code, where 0 means success and any other value is a failure with a specific reason. `ConditionalAccessStatus` says whether policies applied, and `AuthenticationRequirement` says whether single-factor or multifactor authentication was required. `DeviceDetail` describes the device.

One more field ties events together: the **correlation ID**. A single sign-in can create several log entries, for example one for the password and one for the MFA step, and they all share one correlation ID. When you find a suspicious entry, search for its correlation ID to see the whole sequence.

### Risk detections are leads, not verdicts

If your licence includes Entra ID Protection, Entra also raises **risk detections** such as a sign-in from an anonymous IP address, a sign-in with unfamiliar properties or credentials found in a leaked list. Treat these as prompts to investigate. A flagged sign-in may be Pat on holiday using a hotel network, and an unflagged sign-in may be an attacker who behaved carefully. So use a detection to decide where to look first, then confirm with the evidence in the logs: the device, the application used, what the account did afterwards and whether the user can explain it when you ask.

### In practice

Start by checking that the logs are actually flowing. In the Entra admin centre, open the diagnostic settings and confirm that all four sign-in categories and the audit category go to your workspace, then run a query to confirm that recent rows exist. A pipeline you never tested is a pipeline you will find broken during an incident.

The next query looks for successful sign-ins from a country the user has not signed in from during the previous 30 days. The first block builds, for each user, the list of countries seen between 30 days ago and yesterday. The second block takes yesterday's and today's successful sign-ins and keeps those whose country is not in that list.

```text
let known = SigninLogs
  | where TimeGenerated between (ago(30d) .. ago(1d)) and ResultType == 0
  | summarize Countries = make_set(tostring(LocationDetails.countryOrRegion)) by UserPrincipalName;
SigninLogs
| where TimeGenerated > ago(1d) and ResultType == 0
| extend Country = tostring(LocationDetails.countryOrRegion)
| join kind=leftouter known on UserPrincipalName
| where isnotempty(Country) and not(set_has_element(Countries, Country))
| project TimeGenerated, UserPrincipalName, Country, IPAddress, AppDisplayName
```

Suppose the result shows pat@contoso.example signing in from 203.0.113.50 to Exchange Online. That is a lead, not proof. Travel, VPNs and mobile networks all cause false positives. Check the device, the application and what the account did next. Then look in `AuditLogs` for changes made by Pat in the following hour. Also check the non-interactive table for the same address, because a token-based session would appear there.

### Common mistakes

- Relying on the default retention in the portal, then finding the logs gone when an incident is discovered weeks later.
- Looking only at interactive sign-ins and missing token replay in the non-interactive logs.
- Looking at sign-ins without audit logs, so the persistence step (a new MFA method, a new app) is missed.
- Treating a failed sign-in as harmless without checking whether a later one from the same IP succeeded.

### Key ideas

- Sign-in logs record authentication attempts and their outcome. Audit logs record changes to the directory. Investigations need both.
- Sign-ins come as interactive, non-interactive, service principal and managed identity. Stolen-token activity often appears only in the non-interactive log.
- Portal retention is limited, so forward logs to a Log Analytics workspace or a SIEM with a diagnostic setting.
- `ResultType` 0 means success, and a correlation ID joins the entries of one sign-in.
- Risk detections and unusual-location queries produce leads that need checking, not verdicts.

### Key terms

- **Sign-in log**: the record of authentication attempts to Entra ID.
- **Audit log**: the record of changes made in the directory.
- **Non-interactive sign-in**: a sign-in by a client app using a stored token, with no user prompt.
- **Log Analytics workspace**: the Azure store where logs are kept and queried with KQL.
- **Correlation ID**: an identifier that links the events of one sign-in.

## Lesson 2: Conditional Access design and break-glass accounts

Passwords are guessed, phished and reused, so a correct password alone should not be enough to get into company data. **Conditional Access** is the rule engine in Entra ID that decides what happens after a user proves who they are. This lesson explains how a policy is built, which baseline policies stop the most common attacks, how to introduce a policy without locking everyone out, and why every tenant needs emergency "break-glass" accounts. You will be able to review a Conditional Access set-up and find its gaps.

### How a policy decides

Think of Conditional Access as a bouncer with a list of rules. Each time someone signs in, Entra ID checks every policy and asks: does this sign-in match the policy's conditions? If it does, the policy's controls apply.

A policy has two halves. **Assignments** say when the policy applies: which users and groups, which applications, and which conditions, such as the location, the device platform, the client app type or the sign-in risk. **Access controls** say what must happen: block access, or grant it only if the user meets requirements such as completing MFA, using a compliant device or changing a risky password. If several policies match one sign-in, all of them apply, and a block always beats a grant.

For example, a policy might read: for all users, signing in to any cloud app, from any location, require MFA. That single sentence is the most valuable policy most organisations can turn on, because it means a stolen password alone no longer opens the door.

### Baseline policies that close the common paths

A few policies cover the attack paths seen most often. **Require MFA for all users** is the start. **Require stronger MFA for administrators** protects the accounts with the most power. **Block legacy authentication** is the next one. Legacy authentication means older protocols, such as basic authentication over IMAP or SMTP, which cannot perform MFA at all. Attackers love them for password spraying (module 36), because a correct guessed password works with no second step.

Some tenants then add **require a compliant or managed device** for sensitive apps, so that a valid password on an attacker's laptop is not enough, and **sign-in risk and user risk policies**, which use Entra ID Protection's risk scores where the licence allows.

Not all MFA is equal. A push approval or a text code can be relayed by a phishing page that sits between the user and the real site (lesson 3). **Phishing-resistant** methods, such as FIDO2 security keys, Windows Hello for Business and certificate-based authentication, check the real web address before they respond, so a look-alike site gets nothing. **Authentication strengths** let a policy demand a particular class of method, for example phishing-resistant only, rather than accepting any MFA. Use them for administrators and other high-value accounts.

### Rolling out safely: report-only and What If

A new policy that affects everyone can lock everyone out, including the administrators who would fix it. Entra ID gives you two safety tools. **Report-only mode** evaluates a policy and records in the sign-in log what it would have done, without enforcing it. Run a policy in report-only mode for a week or two, read the results, and fix the surprises, such as a service that cannot do MFA, before switching it on. The **What If** tool lets you enter a particular user, app and set of conditions and shows which policies would apply, so you can test a case directly.

### Break-glass accounts

Even a careful design can fail. A policy may be written wrongly, MFA services may be down, or a federated identity provider may be unavailable. If every administrator is locked out at once, nobody can undo the damage. **Break-glass accounts**, which Microsoft calls emergency access accounts, are the way back in.

Microsoft's guidance, which you should check against its current page, is to create at least two. They are cloud-only accounts on the tenant's `onmicrosoft.com` domain, not federated and not synchronised from on-premises Active Directory, so they do not depend on those systems working. Give them the Global Administrator role. In Privileged Identity Management make that assignment permanent and active rather than eligible, so nobody has to activate it during an outage. Do not tie them to a named person or a phone. Protect them with a phishing-resistant method, a FIDO2 passkey or certificate-based authentication, preferably different from the method your normal administrators use. Exclude them from any Conditional Access policy that blocks or restricts sign-in, using a dedicated group, because a policy that demands MFA from the break-glass account may be exactly what is broken. Store the credentials in separate, secure locations.

Because these accounts are powerful and sit outside the normal protection, they must be watched. Alert on any sign-in at all, and send it to the on-call team. Test them on a schedule, at least every 90 days according to Microsoft, and after a real use do a review to decide whether the use was a drill, a genuine emergency or misuse.

### Gaps that make a good design fail

Policies fail quietly through gaps. An exclusion group that began with two service accounts grows to forty. A policy covers only some platforms, so attackers use the one platform it skips. An application is not in scope at all. A legacy protocol is still allowed for one old mail client. Each exclusion needs an owner and a reason, and you should review the list regularly. Attackers with an administrator role also edit policies, so changes to Conditional Access in the audit log deserve attention.

### In practice

List every policy with its state (on, off or report-only) and every exclusion, and ask the owner of each exclusion why it exists. Write the break-glass alert as a query on `SigninLogs` that filters on the break-glass accounts' object IDs and fires when the count is above zero. Microsoft's emergency access page shows this pattern. Run a supervised drill: sign in with a break-glass account, record the result, confirm the alert fired, and change the credential afterwards if policy says so. Review `AuditLogs` for Conditional Access changes every week.

### Common mistakes

- Enforcing a new policy for everyone with no report-only period and no emergency account, and locking out the administrators.
- Excluding "service accounts" or executives from MFA "for convenience".
- Never monitoring or testing the break-glass accounts, so a misuse goes unseen and a lockout finds them broken.
- Trusting named locations or IP ranges alone as proof of a legitimate user.

### Key ideas

- A policy pairs assignments (who, what, when) with controls (block, or grant with conditions), and all matching policies apply.
- Baseline policies require MFA, protect administrators more strongly, block legacy authentication and, where possible, require managed devices.
- Phishing-resistant methods defeat relay phishing, and authentication strengths let a policy demand them.
- Report-only mode and What If let you test before enforcing.
- Break-glass accounts are cloud-only, excluded from blocking policies, protected by phishing-resistant methods, alerted on every use and tested regularly.

### Key terms

- **Conditional Access**: Entra ID's policy engine for access decisions.
- **Legacy authentication**: older sign-in protocols that do not support MFA.
- **Authentication strength**: a policy requirement for a class of sign-in method.
- **Report-only mode**: a state where a policy is evaluated and logged but not enforced.
- **Break-glass account**: an emergency administrator account that works when normal sign-in is broken.

## Lesson 3: Token theft, adversary-in-the-middle phishing and session hijack defences

Many people believe MFA makes an account safe. It makes it much safer, but a determined attacker can steal the result of a successful MFA sign-in instead of attacking the sign-in itself. This lesson explains what a token is and why stealing one works, how a phishing proxy captures a session, what the theft looks like in your logs, which controls stop it, and how to respond properly when it has already happened. You will be able to explain why resetting a password is not enough and list the steps that are.

### What happens when you sign in

When Pat signs in to Microsoft 365, she proves who she is once, with a password and an MFA approval. It would be unbearable to repeat that for every email she opens, so Entra ID gives her browser or app credentials called tokens. An **access token** is short-lived and is shown to each service to prove she is allowed in. A **refresh token** lives much longer and lets the app quietly get new access tokens without asking Pat again. In a browser, a **session cookie** does the same job for the web page.

The key point for a defender is that the service trusts whoever presents a valid token. It does not ask whether the holder is the same person who typed the password. A stolen token therefore works like a stolen key. It carries the proof that MFA was already completed, so MFA never appears a second time.

### Adversary-in-the-middle phishing

An **adversary-in-the-middle (AiTM)** phishing attack steals the token by sitting between the victim and the real sign-in page. Pat receives an email with a link to what looks like the Microsoft sign-in page. It is actually a proxy run by an attacker. When she types her password, the proxy passes it to the real Microsoft page. When Microsoft asks for MFA, the proxy shows her the real prompt, she approves it, and Microsoft issues the session. The proxy, which sees everything in transit, copies the session cookie. The attacker then loads that cookie into their own browser and is Pat, from their own machine.

Code-based and push-based MFA do not stop this, because Pat genuinely completed them. This is why the strength of the MFA method matters. The email lure itself is covered in module 18.

Tokens can also be stolen in other ways. Malware on an endpoint can read cookies and tokens from the browser or the operating system. An unlocked laptop can be used directly, and tokens that appear in logs or source code can be copied.

### What the theft looks like in the logs

The signs are inconsistencies. A session that began in one place is later used from a different IP address, country or browser without a new authentication step. A non-interactive sign-in appears from an address the user has never used. An MFA requirement is shown as satisfied by a claim already carried in the token, so the user was never asked. After access, you often see mailbox rules that forward or hide mail, new MFA methods registered, or an unusual application reading the mailbox. Lesson 1's non-interactive log and the audit log are where you find these.

### Defences, strongest first

Phishing-resistant authentication comes first. FIDO2 keys and Windows Hello bind the sign-in to the real domain, so a proxy on a look-alike domain cannot obtain a working response. If the attacker cannot complete the sign-in, there is no session to steal.

Second, require a device that is known. A Conditional Access policy that demands a compliant or hybrid-joined device means a cookie replayed from an attacker's own computer fails the device check. Third, **token protection** binds sign-in session tokens to the device that received them, so a copied token will not work elsewhere. Its coverage is narrow: at the time of checking, Microsoft lists native apps for Exchange Online, SharePoint Online and Teams on supported Windows, macOS and iOS devices, with browser support in preview for only a few web apps. Check Microsoft's documentation for the current list.

Fourth, **Continuous Access Evaluation (CAE)** allows supporting services to react to events such as a disabled account, a password change or a new network location within minutes, instead of waiting for the token to expire. Also useful are a shorter sign-in frequency for sensitive apps, blocking access to high-value data from unmanaged devices, training users to check addresses and report suspicious sign-in pages, and filtering mail at the gateway.

### Responding to a stolen session

Suppose a query shows Pat's session used from 198.51.100.20, and she did not travel. The instinct is to reset her password. That is necessary but not sufficient, because the attacker already holds a refresh token that may stay valid after the reset. The response is a set of steps.

1. Confirm with Pat through a separate channel, such as a phone call to a known number.
2. Revoke her sessions, which invalidates her refresh tokens and browser session cookies.
3. Reset her password.
4. Review and remove any new MFA methods, mailbox rules and application consents the attacker added.
5. Check what the account accessed, so you can tell the business what was exposed.

The persistence checks matter as much as the revocation. If a new MFA method remains, the attacker simply signs in again. Write the sequence into your incident runbook ahead of time, so that whoever is on call at night does not have to remember it and does not stop after the first step.

### In practice

Revoke sessions with the Microsoft Graph PowerShell module, only on accounts you are authorised to administer. The `Revoke-MgUserSignInSession` command resets the user's `signInSessionsValidFromDateTime` property to the current time, so every refresh token and session cookie issued before that moment stops working. Microsoft's documentation lists `User.RevokeSessions.All` as the least privileged permission for it, so request that scope rather than a broad one.

```powershell
Connect-MgGraph -Scopes "User.RevokeSessions.All"
Revoke-MgUserSignInSession -UserId "pat@contoso.example"
```

Existing access tokens can stay valid until they expire, which is one hour by default, unless the service and the client support CAE, in which case Microsoft says revocation is enforced in near real time (with up to 15 minutes of delay in some cases). Immediately afterwards, list recent `AuditLogs` entries for the user, looking for "User registered security info", "Add member to role" and "Consent to application", and search the unified audit log for new mailbox rules that forward or delete mail.

### Common mistakes

- Resetting only the password and leaving the attacker's refresh token valid.
- Assuming any MFA protects against phishing. Codes and push approvals can be relayed.
- Ignoring non-interactive sign-ins and sign-ins from a new IP with no authentication event.
- Removing the attacker's access but leaving behind a new MFA method, which lets them return.

### Key ideas

- After sign-in, access tokens, refresh tokens and session cookies prove identity, and a stolen one bypasses MFA.
- AiTM phishing relays the real sign-in through a proxy and captures the session cookie.
- Look for sessions used from a new address or browser without a new sign-in, plus new mailbox rules and MFA methods.
- Defend with phishing-resistant authentication, device requirements, token protection and CAE.
- Respond by revoking sessions, resetting the password, removing persistence and reviewing what was accessed.

### Key terms

- **Access token and refresh token**: the credentials a service issues after sign-in.
- **AiTM phishing**: a phishing proxy that captures the session after the victim completes MFA.
- **Phishing-resistant MFA**: methods bound to the real website domain, such as FIDO2.
- **Token protection**: binding a token to the device that received it.
- **Continuous Access Evaluation (CAE)**: near real-time revocation of access after an event.

## Lesson 4: OAuth consent abuse and app registrations

Sometimes an attacker does not want your password or your token. They want you to hand them access voluntarily. When you click "Sign in with Microsoft" on a third-party app, a screen asks whether the app may read your mail or files. If you click Accept, the app receives its own long-lived access that no password change cancels and no MFA prompt guards. This lesson explains how applications are represented in Entra ID, how attackers abuse the consent step, how to spot it and how to remove it. You will be able to review the apps in a tenant and respond to a malicious consent.

### Applications, identities and permissions

An application that works with Entra ID needs an identity, just as a person does. The **app registration** is the definition of the application: its name, where it signs users in and which permissions it asks for. When the app is used in your tenant, an **enterprise application**, also called a **service principal**, is created as that app's instance and identity in your directory. The registration is the blueprint, and the service principal is the thing that actually receives access.

An app obtains access through **permissions**, also called scopes. A **delegated** permission lets the app act on behalf of a signed-in user, so it can reach only what that user can reach. An **application** permission lets the app act as itself with no user present, often across the whole tenant. A mail app reading Pat's inbox uses delegated permission. A backup tool reading every mailbox in the company uses application permission. The second is far more dangerous in the wrong hands.

**Consent** is the approval of those permissions, given by the user or by an administrator.

### How consent phishing works

In **consent phishing**, the attacker registers an app with a convincing name, such as "Contoso Document Viewer", and sends Pat a link. The link opens a genuine Microsoft consent screen. There is no fake page, so the usual advice to check the web address does not help. The screen lists the permissions requested, and if Pat clicks Accept, the attacker's app receives a token with those permissions.

From then on the attacker reads her mail through the app, and resetting her password does nothing, because the app's access is a separate grant. The permissions to worry about include `Mail.Read` and `Mail.ReadWrite`, `Files.ReadWrite.All`, `offline_access`, which gives a long-lived refresh token, and any application permission that works across the whole tenant. A request for broad permissions from an unknown publisher is a warning sign.

A second route is for an attacker who already has a foothold to **add a credential to an existing app** or register a new app for persistence. Secrets and certificates belonging to apps survive user password resets and normally involve no MFA, so they make a quiet back door.

### Controls that make consent safe

You prevent most of this with consent settings. Restrict **user consent** so that users can approve only low-risk permissions from verified publishers, or none at all. Turn on the **admin consent workflow**, so that a user who needs an app can send a request that an administrator reviews, rather than approving it alone. Review any request for high-privilege permissions carefully. Limit who is allowed to register applications. Finally, remove apps nobody uses, and remove old secrets, because each is a lingering opening.

### Detecting abuse

Consent and app changes are recorded in `AuditLogs`. The activity names to watch include "Consent to application", "Add service principal", "Add app role assignment to service principal", "Add service principal credentials" and "Update application - Certificates and secrets management". For each, check which permissions were granted, who published the app, whether the publisher is verified, and whether the user normally does this kind of thing. A consent to an unverified publisher asking for `Mail.ReadWrite` from a user in finance, at three in the morning, deserves immediate attention. A new credential added to a long-established app by an unusual account is equally suspicious.

### Responding

Treat a malicious consent as an incident in its own right. Revoke the consent grants first, then delete or disable the service principal, so that the access is gone. Rotate any credentials the app held. Revoke the user's sessions as in lesson 3. Then work out what the app read, using the unified audit log for mailbox and file access, because removing the app does not undo what it already copied, and that scope determines who must be told. Finish by tightening the consent settings that allowed the grant, or the next lure will work the same way.

### In practice

Open the Entra admin centre's consent and permissions settings and confirm that users cannot approve arbitrary apps. Test the admin consent workflow with a harmless app. Export the enterprise applications that hold high-privilege permissions and ask each owner whether the application is still needed. Write a KQL query on `AuditLogs` that alerts on consent to apps with an unverified publisher and on new credentials added to existing apps. Remove the permission grants before deleting the application, so that you can see the full list of what was granted while it still exists.

### Common mistakes

- Allowing every user to consent to any app by default.
- Assuming a Microsoft-looking consent screen means the app is trustworthy.
- Leaving old apps with long-lived secrets that nobody owns.
- Deleting the app but not reviewing what data it already read.

### Key ideas

- An app registration is the blueprint, and the enterprise application (service principal) is its identity in your tenant.
- Delegated permissions act for a user. Application permissions act as the app itself and are often tenant-wide.
- Consent phishing uses a real consent screen, so the attacker gets access that survives password resets.
- Restrict user consent, use the admin consent workflow and remove unused apps and secrets.
- Detect in `AuditLogs`, then revoke grants, remove the app, rotate credentials and review what was read.

### Key terms

- **App registration**: the definition of an application in Entra ID.
- **Service principal (enterprise application)**: the application's identity within a tenant.
- **Delegated and application permissions**: access on behalf of a user, or as the app itself.
- **Consent phishing**: tricking a user into granting a malicious app access.
- **Admin consent workflow**: a process for users to request administrator approval of an app.

## Lesson 5: Hybrid risks: Entra Connect, AD FS and protecting the sync server

Many organisations did not start in the cloud. They have an on-premises Active Directory that has run for years, and they connected it to Entra ID so that staff use one set of credentials for both. That connection is convenient, and it also creates a bridge: weaknesses on either side can become a way across it. This lesson explains how the two directories are linked, which servers sit on the bridge and why they are such valuable targets, and how to protect, monitor and recover them. You will be able to name the Tier 0 assets in a hybrid environment and say what to watch on each.

### How the two directories are joined

In a **hybrid identity** setup, the on-premises directory (module 55) remains the source of truth for users and groups, and a tool called **Microsoft Entra Connect** copies those objects to Entra ID. A Connect server therefore holds highly privileged credentials for both sides: an account that can read and write the on-premises directory, and an account that can write to the cloud directory. Whoever controls the server can influence both.

Entra Connect, and the sign-in method you choose, decide where a password is checked. With **password hash synchronisation**, a derived form of the password hash is synchronised so Entra ID checks passwords itself. With **pass-through authentication**, Entra ID hands each password to an agent on a local server, which checks it against Active Directory. With **federation**, typically through **Active Directory Federation Services (AD FS)**, Entra ID sends the user to your own servers, which check the user and return a signed token. **Seamless single sign-on** lets domain-joined computers sign in without retyping. Each design places a different amount of trust in on-premises servers.

### Why federation and sync servers are special

Consider AD FS. After it authenticates a user, it issues a signed token, using a **token-signing certificate**, that tells Entra ID who the user is. Entra ID trusts any token carrying a valid signature. Now imagine an attacker who has taken control of the AD FS server and copied the certificate's private key. They can forge tokens for any federated user, including a Global Administrator, with no password and no MFA, because the signature is genuine. This is often called a **Golden SAML** attack, after the token format (SAML) it forges. Many organisations have moved away from AD FS to Entra ID's own authentication to remove the risk entirely.

Similar reasoning applies to the Connect server and to pass-through authentication agents. If an attacker runs code on them, they can read credentials, watch passwords pass by or alter what is synchronised. Because compromise of any of these servers can compromise the whole identity system, they belong in **Tier 0** (module 55), the group of assets that control identity for the environment.

### Protecting the bridge

Give these servers the same protection as a domain controller. Install them on hardened servers that do nothing else, with no email, no web browsing and no unrelated software. Limit administrator rights to a small named group who use privileged workstations, and keep the servers patched.

Then reduce the damage that a compromise on one side can do to the other. Do not synchronise your **privileged on-premises accounts**, such as domain administrators, to the cloud. Keep cloud administrators **cloud-only**, so a takeover of on-premises Active Directory does not hand over the cloud. In the other direction, avoid giving on-premises accounts roles in Entra ID.

### What to monitor

Alert on changes to the sync configuration and on sign-ins by the sync service accounts from any address other than the server itself. Watch the audit log for changes to federation, such as the activities "Set federation settings on domain", "Set domain authentication" and "Add verified domain", for new trusted domains, and for unusual activity involving the token-signing certificate. Look for directory changes made by the sync account that do not fit normal synchronisation. On the servers themselves, use Windows logon events and administrator activity records (module 32), and alert on any interactive logon that is not by a named administrator. Monitoring only the cloud while ignoring the on-premises servers that vouch for it leaves the most important evidence unseen.

### Responding when a sync or federation server is suspect

Assume the worst. If a sync or federation server may be compromised, treat the whole identity system as exposed. Rebuild the server from a clean state instead of cleaning it, rotate the service account credentials and, for AD FS, replace the token-signing certificates in the right order so tokens signed with the old key stop working. Revoke sessions, and review `AuditLogs` for new federation trusts and privileged role changes. Resetting user passwords alone changes nothing if the attacker still holds the signing key.

### In practice

Make an inventory of the identity servers, their administrators and the sign-in method each uses, and mark them Tier 0 in your asset list (module 47). Check which Entra ID administrators are synchronised from on-premises, and plan to replace each with a cloud-only account. Create alerts for changes to federation settings, for new federated domains and for sign-ins by the sync account, then test that they fire. Compare the AD FS and Entra Connect versions with current vendor guidance. If you still run AD FS, record a plan to retire it.

### Common mistakes

- Treating the sync server as an ordinary member server, with the same administrators and software as the rest.
- Synchronising domain administrators to the cloud and giving them cloud roles.
- Monitoring cloud sign-ins but not the on-premises servers that vouch for them.
- Resetting user passwords after a federation compromise and leaving the token-signing key unchanged.

### Key ideas

- Entra Connect copies identities to the cloud, and its server holds powerful credentials on both sides.
- Sign-in designs (password hash sync, pass-through authentication, federation) place different trust in on-premises servers.
- A stolen AD FS token-signing key lets an attacker forge any user's token with no password or MFA.
- Treat sync, federation and agent servers as Tier 0, and keep privileged accounts separate between on-premises and cloud.
- After a suspected compromise, rebuild, rotate credentials and certificates, revoke sessions and review federation changes.

### Key terms

- **Microsoft Entra Connect**: the tool that synchronises on-premises AD identities to Entra ID.
- **Federation (AD FS)**: letting an on-premises service vouch for users by issuing signed tokens.
- **Token-signing certificate**: the key that proves federation tokens are genuine.
- **Golden SAML**: forging federation tokens using a stolen signing key.
- **Tier 0**: the assets that control identity for the whole environment.
