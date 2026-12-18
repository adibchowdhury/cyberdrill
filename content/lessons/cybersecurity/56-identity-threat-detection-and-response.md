# Module 56: Identity Threat Detection and Response for Entra ID and Hybrid

Most attacks on cloud services now start with a stolen identity, not a technical flaw. A sign-in that looks valid, a session token that is replayed from another country, an app that a user was tricked into approving, or a compromised sync server in the data centre can all give an attacker lasting access without malware. This module teaches how to see these attacks in Microsoft Entra ID (formerly Azure AD) and in hybrid environments that connect it to on-premises Active Directory, how to design Conditional Access so it stops them, and how to respond. It takes the defender's view only. Examples use invented names and the documentation address ranges 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24. Product names and portal menus change often, so check Microsoft's current documentation before applying any setting.

## Lesson 1: Entra ID sign-in and audit logs

You cannot detect what you do not record. Entra ID records two kinds of events, and an investigation needs both.

### Key ideas
- **Sign-in logs** record authentication events: who signed in, to which application, from which IP address and location, with which device, whether MFA was required and satisfied, which Conditional Access policies applied and whether the attempt succeeded.
- Sign-ins come in several types: **interactive** (a person typed a password or approved MFA), **non-interactive** (a client app used a refresh token on the user's behalf), **service principal** (an application signing in with its own credential) and **managed identity**. Attackers who steal tokens often appear in the non-interactive logs, so looking only at interactive sign-ins misses them.
- **Audit logs** record changes to the directory: new or changed users, role assignments, MFA method registrations, app registrations, consent grants, Conditional Access edits and password resets. Persistence usually shows up here.
- The portal keeps logs only for a limited time, which depends on licence. For investigations, send them to a **Log Analytics workspace** or a SIEM (module 34) with a diagnostic setting, and keep them for as long as your policy requires.
- In Log Analytics the main tables are `SigninLogs`, `AADNonInteractiveUserSignInLogs`, `AADServicePrincipalSignInLogs` and `AuditLogs`. Mailbox activity, such as new inbox rules, is in Microsoft 365's unified audit log.
- Useful fields: `UserPrincipalName`, `IPAddress`, `Location`, `AppDisplayName`, `ResultType` (0 means success), `ConditionalAccessStatus`, `AuthenticationRequirement` and `DeviceDetail`. A **correlation ID** ties together the events from one sign-in.
- Entra ID Protection adds **risk detections** (such as anonymous IP, unfamiliar sign-in properties or leaked credentials) where licensed. Treat them as leads to investigate, not verdicts.

### In practice
- Check that diagnostic settings send all four sign-in and audit categories to your workspace, and test that data arrives.
- A starting KQL query (module 35) for successful sign-ins from a new country for each user in the last day, compared with the previous 30 days:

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

- Treat the result as a lead: travel, VPNs and mobile networks cause false positives. Check the device, the app and what the account did next.

### Common mistakes
- Relying on the default retention in the portal, then finding the logs gone when an incident is discovered weeks later.
- Looking only at interactive sign-ins and missing token replay in the non-interactive logs.
- Looking at sign-ins without audit logs, so the persistence step (a new MFA method, a new app) is missed.
- Treating a failed sign-in as harmless without checking whether a later one from the same IP succeeded.

### Key terms
- **Sign-in log**: the record of authentication attempts to Entra ID.
- **Audit log**: the record of changes made in the directory.
- **Non-interactive sign-in**: a sign-in by a client app using a stored token, with no user prompt.
- **Log Analytics workspace**: the Azure store where logs are kept and queried with KQL.
- **Correlation ID**: an identifier that links the events of one sign-in.

## Lesson 2: Conditional Access design and break-glass accounts

Conditional Access is the policy engine that decides, for each sign-in, whether to allow, require more proof or block. A good design closes common attack paths. A careless one locks out everyone, including the administrators who would fix it.

### Key ideas
- A **Conditional Access policy** has assignments (which users, apps and conditions such as location, device platform and risk) and controls (block, or grant with requirements such as MFA, a compliant device or a password change).
- Common baseline policies: require MFA for all users; require stronger MFA for administrators; block **legacy authentication** (older protocols that cannot do MFA, a favourite for password spraying, module 36); require a compliant or managed device for sensitive apps; and apply sign-in risk and user risk policies where licensed.
- Prefer **phishing-resistant** methods (FIDO2 security keys, Windows Hello for Business, certificate-based authentication) for administrators and other high-value accounts. Push approvals and codes can be relayed by a phishing proxy (lesson 3).
- **Authentication strengths** let a policy require a specific class of method, such as phishing-resistant only, instead of any MFA.
- Use **report-only mode** to see what a policy would have done before enforcing it, and the **What If** tool to test a particular sign-in.
- **Break-glass (emergency access) accounts** are two or more cloud-only accounts that can still sign in if Conditional Access, MFA or the federation service fails. Typical practice: use long, random passwords stored offline in separate secured locations, give them the Global Administrator role, exclude them from the normal policies and, where possible, protect them with a phishing-resistant method such as a FIDO2 key. Do not tie them to individuals or to on-premises accounts.
- Because these accounts are powerful and unprotected by normal policies, **monitor them closely**: alert on any sign-in at all, and test them on a schedule so you know they work.
- Policies can also fail by gaps: excluded groups that grew too large, unmanaged apps not covered, and policies that apply only to some platforms.

### In practice
- List all policies, their state (on, off, report-only) and every exclusion. Each exclusion needs an owner and a reason.
- Create the alert for break-glass sign-ins, for example a query on `SigninLogs` filtered to their user principal names that notifies the on-call team immediately.
- Run through a test: sign in with a break-glass account under supervision, record the result and rotate the credential afterwards.
- Review Conditional Access changes in `AuditLogs` regularly. An attacker with an administrator role may weaken a policy.

### Common mistakes
- Enforcing a new policy for everyone with no report-only period and no emergency account, and locking out the administrators.
- Excluding "service accounts" or executives from MFA "for convenience".
- Never monitoring or testing the break-glass accounts, so a misuse goes unseen and a lockout finds them broken.
- Trusting named locations or IP ranges alone as proof of a legitimate user.

### Key terms
- **Conditional Access**: Entra ID's policy engine for access decisions.
- **Legacy authentication**: older sign-in protocols that do not support MFA.
- **Authentication strength**: a policy requirement for a class of sign-in method.
- **Report-only mode**: a state where a policy is evaluated and logged but not enforced.
- **Break-glass account**: an emergency administrator account that works when normal sign-in is broken.

## Lesson 3: Token theft, adversary-in-the-middle phishing and session hijack defences

After a user signs in with MFA, the cloud issues tokens, and a token is as good as a password until it expires. Stealing the token skips the MFA step entirely.

### Key ideas
- A successful sign-in produces an **access token** (short lived, presented to the service) and a **refresh token** (longer lived, used to get new access tokens), plus a **session cookie** for browser sessions. Whoever presents them is treated as the user.
- **Adversary-in-the-middle (AiTM) phishing** puts a proxy between the victim and the real sign-in page. The victim enters their password and completes MFA on the real service through the proxy, and the proxy captures the resulting session cookie. The attacker then replays it from their own machine. A phishing email lure is covered in module 18.
- Other routes to a token: malware on an endpoint that reads cookies and tokens from the browser or the operating system, a stolen unlocked laptop and tokens exposed in logs or code.
- Signs in the logs: a session that begins in one place and is later used from another IP address, country or user agent without a new authentication; a non-interactive sign-in from an unfamiliar address; MFA satisfied by "previously performed" claims; and, after access, new inbox rules, new MFA methods or mail access by an unusual app.
- Defences, from strongest: **phishing-resistant authentication** (FIDO2 or Windows Hello check the website's real domain, so a proxy cannot relay it); **device-bound sessions** through requiring compliant or hybrid-joined devices in Conditional Access; **token protection** (binding tokens to the device, for supported apps and platforms); and **Continuous Access Evaluation (CAE)**, which lets services react to events such as a disabled account or a changed IP in near real time rather than waiting for the token to expire.
- Also: shorter sign-in frequency for sensitive apps, blocking access from unmanaged devices to high-value data, user training on checking addresses and **reporting** phishing, and filtering at the mail gateway (module 18).
- **Response** to a stolen session: resetting the password is not enough, because existing refresh tokens may still be valid. **Revoke sessions**, reset the password, review and remove any new MFA methods, inbox rules and app consents, and check what the account accessed.

### In practice
- Revoke the sessions of a compromised user with Microsoft Graph PowerShell (only on accounts you are authorised to administer, and after confirming the account's identity through a separate channel):

```powershell
Connect-MgGraph -Scopes "User.ReadWrite.All"
Revoke-MgUserSignInSession -UserId "pat.example@contoso.example"
```

- Immediately afterwards, list recent `AuditLogs` entries for the user: "User registered security info", "Add member to role" and "Consent to application".
- Search the unified audit log for new mailbox rules that forward or delete mail.

### Common mistakes
- Resetting only the password and leaving the attacker's refresh token valid.
- Assuming any MFA protects against phishing. Codes and push approvals can be relayed.
- Ignoring non-interactive sign-ins and sign-ins from a new IP with no authentication event.
- Removing the attacker's access but leaving behind a new MFA method, which lets them return.

### Key terms
- **Access token and refresh token**: the credentials a service issues after sign-in.
- **AiTM phishing**: a phishing proxy that captures the session after the victim completes MFA.
- **Phishing-resistant MFA**: methods bound to the real website domain, such as FIDO2.
- **Token protection**: binding a token to the device that received it.
- **Continuous Access Evaluation (CAE)**: near real-time revocation of access after an event.

## Lesson 4: OAuth consent abuse and app registrations

An attacker does not always need the user's password. A convincing consent screen can give a malicious app lasting access to mail and files, and MFA never appears.

### Key ideas
- In Entra ID, an **app registration** defines an application, and its **enterprise application** (service principal) is the instance in your tenant. An app can hold **permissions** (scopes) that let it read mail, files or directory data, either **delegated** (acting for a signed-in user) or **application** (acting as itself, with no user).
- **Consent** is the user's or an administrator's approval of those permissions. In **consent phishing**, the attacker creates an app with a plausible name and sends a link that opens a real Microsoft consent prompt. If the user clicks Accept, the attacker's app holds a token with the granted permissions, and password changes do not cancel it.
- Risky permissions include `Mail.Read`, `Mail.ReadWrite`, `Files.ReadWrite.All`, `offline_access` (long-lived refresh) and any application permission that works across the whole tenant. A request for broad permissions from an unknown publisher is a warning sign.
- Attackers with a foothold may also **add credentials to an existing app** or register a new one for persistence, because secrets and certificates on apps survive user password resets and rarely use MFA.
- Controls: restrict **user consent** so users can approve only low-risk permissions from verified publishers or none; turn on the **admin consent workflow** so users can request approval; require review of high-privilege permission requests; limit who can register apps; and remove unused apps and old secrets.
- Detect in `AuditLogs`: "Consent to application", "Add service principal", "Add app role assignment to service principal", "Add service principal credentials" and "Update application - Certificates and secrets management". Check the permissions, the publisher and whether the user normally does this.
- Respond: revoke the consent grants, delete or disable the service principal, rotate any credentials, revoke the user's sessions and review what the app read (mail and file access appears in the unified audit log).

### In practice
- Review current consent settings in the Entra admin centre and tighten user consent. Test the admin consent workflow with a harmless app.
- Export enterprise applications with high-privilege permissions, and ask each owner whether it is still used.
- Create a KQL query to alert on consent grants to apps with an unverified publisher, and on new credentials added to existing apps.
- Remove the permission grants first, then the app, so a deleted app cannot be recreated by the same link.

### Common mistakes
- Allowing every user to consent to any app by default.
- Assuming a Microsoft-looking consent screen means the app is trustworthy.
- Leaving old apps with long-lived secrets that nobody owns.
- Deleting the app but not reviewing what data it already read.

### Key terms
- **App registration**: the definition of an application in Entra ID.
- **Service principal (enterprise application)**: the application's identity within a tenant.
- **Delegated and application permissions**: access on behalf of a user, or as the app itself.
- **Consent phishing**: tricking a user into granting a malicious app access.
- **Admin consent workflow**: a process for users to request administrator approval of an app.

## Lesson 5: Hybrid risks: Entra Connect, AD FS and protecting the sync server

In a hybrid environment, on-premises Active Directory and Entra ID trust each other. A weakness on either side can become a way into the other, and the servers that connect them are some of the most valuable targets.

### Key ideas
- **Microsoft Entra Connect** (Connect Sync) copies users, groups and, depending on the settings, password hash data from on-premises Active Directory to Entra ID. The server holds a highly privileged account in the on-premises directory and one in the cloud. Whoever controls the server can influence both.
- Common sign-in designs: **password hash synchronisation**, **pass-through authentication**, **federation with AD FS** and **seamless single sign-on**. Each places different trust on on-premises servers. Pass-through authentication agents and AD FS servers process sign-ins, so compromise of either is serious.
- **AD FS** issues signed tokens (SAML) with a **token-signing certificate**. An attacker who steals the private key can forge tokens for any federated user, including administrators, without a password or MFA (often called a Golden SAML attack). Many organisations have moved from AD FS to Entra ID's own authentication to remove this risk.
- Treat the Entra Connect server, AD FS servers and the pass-through agents as **Tier 0** assets (module 55): the same protection as a domain controller. Install them on hardened servers, give them no other role, restrict administrators to a small group with privileged workstations and keep them patched.
- Reduce exposure: do not sync **privileged on-premises accounts** to the cloud, and keep cloud administrators **cloud-only** so a compromise of on-premises AD does not give cloud administrator rights. Likewise, avoid giving on-premises accounts roles in Entra ID.
- Detect: changes to the sync configuration; sign-ins by the sync accounts from any address other than the server; new or changed federation settings or certificates (look for "Set federation settings on domain" and "Add domain to company" in `AuditLogs`); new trusted domains; unusual token-signing certificate activity; and directory changes made by the sync account that do not match normal synchronisation.
- On the Windows side, watch logon events and administrator activity on the sync and AD FS servers (module 32) and alert on any interactive logon that is not by a named administrator.
- Respond: if a sync or federation server may be compromised, treat the whole identity system as exposed. Rebuild the server from a clean state, rotate the service account and, for AD FS, the token-signing certificates, revoke sessions and review audit logs for new federation trusts and privileged changes.

### In practice
- Inventory the identity servers, their administrators and the sign-in method each uses. Mark them Tier 0 in your asset list (module 47).
- Check which Entra ID administrators are synced from on-premises, and plan to replace each with a cloud-only account.
- Create alerts for changes to federation settings, new federated domains and sign-ins from the sync account, and test that they fire.
- Compare the AD FS and Entra Connect patch levels with current vendor guidance. If you still run AD FS, record a plan to retire it.

### Common mistakes
- Treating the sync server as an ordinary member server, with the same administrators and software as the rest.
- Synchronising domain administrators to the cloud and giving them cloud roles.
- Monitoring cloud sign-ins but not the on-premises servers that vouch for them.
- Resetting user passwords after a federation compromise and leaving the token-signing key unchanged.

### Key terms
- **Microsoft Entra Connect**: the tool that synchronises on-premises AD identities to Entra ID.
- **Federation (AD FS)**: letting an on-premises service vouch for users by issuing signed tokens.
- **Token-signing certificate**: the key that proves federation tokens are genuine.
- **Golden SAML**: forging federation tokens using a stolen signing key.
- **Tier 0**: the assets that control identity for the whole environment.
