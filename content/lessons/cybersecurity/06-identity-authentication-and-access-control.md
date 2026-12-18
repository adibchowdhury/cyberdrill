# Module 6: Identity, Authentication and Access Control

Most breaches involve a valid account being used by the wrong person. Attackers steal, guess or buy credentials because logging in is easier than breaking in. This module covers how defenders prove who a user is, decide what they may do, and limit the damage when a credential is lost. It covers passwords and password managers, multi-factor authentication (MFA), access control models, least privilege and single sign-on. Use the commands only on systems you own or are authorised to administer. Example names use the reserved domain `example.com`.

## Lesson 1: Identity, authentication and authorisation

Three separate questions sit behind every login: who are you, can you prove it, and what are you allowed to do? Mixing them up leads to design mistakes and confusing incident reports.

### Key ideas
- **Identity** is the claim: a username, an email address or a device name. Anyone can type a claim, so on its own it proves nothing.
- **Authentication** (authn) checks the claim by asking for proof. Proof comes from something you **know** (a password or PIN), something you **have** (a phone, a security key, a smart card) or something you **are** (a fingerprint or face). These are the **authentication factors**.
- **Authorisation** (authz) decides what an authenticated identity may do: which files to open, which servers to reach, which settings to change. It happens after authentication.
- **Accounting** (or auditing) records what the identity did. Together these are often called **AAA**: authentication, authorisation and accounting.
- Accounts come in kinds: **user accounts** for people, **privileged accounts** such as administrators, **service accounts** used by applications, and **shared** or **generic accounts** used by several people. Shared accounts break accountability, because the log cannot say who did something.
- **Identity lifecycle** (joiner, mover, leaver): create accounts when people join, adjust access when they change role, and disable accounts the day they leave. Accounts left behind are a favourite target.
- The **identity provider** (IdP) holds identities and authenticates them. In many organisations this is Active Directory or a cloud directory such as Microsoft Entra ID.

### In practice
- See who you are and which groups your Windows token carries:

```powershell
whoami /all
```

- On Linux, show your user, group IDs and recent logins:

```bash
id
last -n 10
```

- List local accounts on a Windows machine and check which are enabled:

```powershell
Get-LocalUser | Select-Object Name, Enabled, LastLogon
```

- When you review a system, ask for each account: whose is it, is it still needed, and could we tell from the logs who used it?

### Common mistakes
- Using "authentication" and "authorisation" as if they mean the same thing. A user can be fully authenticated and still correctly denied.
- Leaving accounts of former staff or contractors enabled.
- Using one shared administrator account because it is convenient, then being unable to attribute actions.

### Key terms
- **Authentication**: proving an identity claim.
- **Authorisation**: deciding what an identity may do.
- **Authentication factor**: a category of proof: know, have or are.
- **Service account**: a non-human account used by an application or scheduled task.
- **Joiner, mover, leaver**: the stages of an account's lifecycle.

## Lesson 2: Passwords, password managers and credential risks

Passwords are still the most common credential, and the most abused. Good guidance has changed in recent years: length and uniqueness matter far more than forced complexity or frequent changes.

### Key ideas
- Attackers rarely guess one password at a time against a login page. They use **credential stuffing** (trying username and password pairs leaked from other sites), **password spraying** (trying a few common passwords across many accounts to avoid lockouts), **phishing**, **infostealer malware** and **brute force** against stolen password hashes.
- Because people reuse passwords, one leak at an unrelated website can unlock work accounts. **Uniqueness** matters as much as strength.
- NIST SP 800-63B (digital identity guidelines) recommends: a minimum length (15 characters when the password is the only factor, 8 when it is one factor of MFA), allowing long passphrases of at least 64 characters, accepting any printable characters, **not** forcing composition rules such as "one capital, one symbol", **not** forcing routine periodic changes, and checking new passwords against lists of known-breached or common passwords. Change a password when there is evidence it is compromised.
- A **password manager** generates and stores a unique random password for every account, so the user remembers one strong passphrase. It also helps against phishing, since it fills in only on the correct site address.
- **Passkeys** (based on FIDO2 and WebAuthn) replace the password with a cryptographic key pair. The private key stays on the user's device, and nothing reusable is sent to the site, which makes them resistant to phishing and stuffing.
- On the defender's side, store passwords only as slow salted hashes (see Module 5). Limit and monitor failed logins, but be careful with hard **account lockout**: attackers can use it to lock real users out.
- **Default and hard-coded credentials** on devices and applications are a classic weakness. Change them at install time.

### In practice
- Check the account lockout and password policy on a Windows machine:

```cmd
net accounts
```

- Find recent failed logons (event ID 4625) in the Windows Security log. Many failures across many different usernames from one source suggests spraying:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 20 |
  Select-Object TimeCreated, Message
```

- On Linux, review failed SSH logins on a system you administer (the log path varies by distribution):

```bash
sudo journalctl -u ssh --since "1 hour ago" | grep "Failed password"
```

- Check whether an address appears in known breaches using the Have I Been Pwned service, and tell users to change reused passwords everywhere.

### Common mistakes
- Forcing a password change every 30 or 90 days. Users respond with predictable patterns such as `Summer2026!` then `Autumn2026!`.
- Requiring complexity but allowing short passwords. `P@ssw0rd!` meets most rules and is one of the first guesses an attacker tries.
- Writing passwords in a shared spreadsheet or chat channel instead of an approved password manager.
- Locking accounts after three failures with no monitoring, which turns a spraying attempt into a denial of service.

### Key terms
- **Credential stuffing**: reusing leaked username and password pairs on other sites.
- **Password spraying**: trying a few common passwords against many accounts.
- **Password manager**: a tool that creates and stores unique passwords.
- **Passkey**: a phishing-resistant credential based on public-key cryptography.
- **Account lockout**: disabling an account after repeated failed logins.

## Lesson 3: Multi-factor authentication and its weak points

MFA requires two or more different factors, so a stolen password alone is not enough. It blocks most credential attacks, but not all methods are equally strong, and attackers have adapted.

{{visual:mfa-second-factor}}

### Key ideas
- True MFA combines **different categories**: a password (know) plus a code from an authenticator app or a hardware key (have). Two passwords, or a password plus a security question, is still one factor type.
- Common methods, from weaker to stronger: **SMS or voice codes** (can be intercepted or redirected by **SIM swapping**), **email codes**, **one-time codes** from an authenticator app (**TOTP**, time-based one-time passwords), **push notifications** with number matching, and **FIDO2 security keys or passkeys**.
- **Phishing-resistant MFA** (FIDO2/WebAuthn and smart cards) binds the login to the real website address, so a fake site cannot capture something usable. CISA recommends it for high-value accounts such as administrators.
- Known attacks against weaker MFA: **MFA fatigue** (also called push bombing), where an attacker repeatedly triggers approval prompts until the user taps Approve; **real-time phishing proxies** that relay the password and the code to the real site; **session token theft**, where malware steals the cookie issued after login so no password or code is needed; and **social engineering of the help desk** to reset a factor.
- Defences: use number matching and show the requesting location in push prompts, prefer phishing-resistant methods for privileged accounts, shorten session lifetimes for sensitive apps, alert on repeated prompts and unfamiliar sign-in locations, and verify identity properly before resetting any factor.
- **Conditional access** (risk-based or adaptive authentication) asks for more proof when something looks unusual, such as a new country or an unmanaged device.
- Plan **recovery**: backup codes stored safely and a controlled process for lost devices. Weak recovery undoes strong MFA.

In the diagram, a look-alike proxy relays a password and one-time code to the real site and copies the session cookie, then a FIDO2 key refuses to answer because the address is wrong.

{{visual:phishing-proxy-fido2}}

### In practice
- A TOTP code is derived from a shared secret and the current time. This is why a phone with a wrong clock produces codes the server rejects.
- On a sign-in log, look for a burst of MFA denials or timeouts followed by a success. That pattern points to push fatigue.
- For a rollout plan, enable MFA first for administrators and remote access (VPN, email, cloud consoles), then everyone else. Keep one or two break-glass admin accounts with strong, offline-stored credentials, excluded from the policy that could lock everyone out, and monitor them closely.

### Common mistakes
- Treating SMS as equal to a hardware key. Any MFA is better than none, but SMS is the weakest common option.
- Exempting executives or service desks from MFA "to avoid friction". Attackers target exactly those accounts.
- Enabling MFA on the main login but leaving legacy protocols, such as old email protocols that cannot do MFA, open as a bypass.
- Resetting a user's MFA after a quick phone call without verifying who is asking.

### Key terms
- **MFA**: authentication using two or more different factor types.
- **TOTP**: a time-based one-time code from an authenticator app.
- **Phishing-resistant MFA**: methods such as FIDO2 that cannot be relayed through a fake site.
- **MFA fatigue**: pestering a user with prompts until they approve one.
- **Break-glass account**: an emergency administrator account kept for when normal sign-in fails.

## Lesson 4: Access control models: RBAC, ABAC and least privilege

Once a user is authenticated, access control decides what they can touch. Good design gives each person the access their job needs and nothing more, so one stolen account cannot reach everything.

### Key ideas
- **Least privilege**: give every user, program and service only the permissions needed for its task, for as long as needed. It limits what an attacker or a mistake can do.
- **Need to know** and **separation of duties** are related. Need to know limits access to information a person requires. Separation of duties splits a sensitive task between people, such as one person requesting a payment and another approving it.
- **Discretionary access control (DAC)**: the owner of a resource decides who gets access. File permissions on Windows and Linux work this way.
- **Mandatory access control (MAC)**: the system enforces labels, such as classifications, and users cannot override them. SELinux is an example on Linux.
- **Role-based access control (RBAC)**: permissions attach to **roles** (Payroll Clerk, Help Desk) and users get roles. It is simple to audit and the most common model in business. Watch for **role explosion**, where hundreds of narrow roles become unmanageable.
- **Attribute-based access control (ABAC)**: decisions use attributes of the user, resource and context, such as department, device compliance and time of day. It is more flexible and more complex.
- **Privileged access management (PAM)** adds controls for admin accounts: separate admin accounts from daily accounts, **just-in-time** elevation that expires, approval and session recording.
- **Privilege creep** happens when people collect access as they change roles and nobody removes the old access. Regular **access reviews** (recertification) fix this.
- Use **groups** to grant access, not individual user entries. It makes reviews and leaver clean-up far easier.

### In practice
- List members of the local Administrators group on Windows. This list should be short and expected:

```powershell
Get-LocalGroupMember -Group "Administrators"
```

- On Linux, see who can use `sudo` and what they can run:

```bash
getent group sudo
sudo -l
```

- Check file permissions in a folder on Linux and on Windows:

```bash
ls -l /srv/finance
```

```cmd
icacls D:\Finance
```

- To design roles for a team, list their daily tasks, map each task to the smallest permission that allows it, group tasks into roles, and write down who approves each role.

### Common mistakes
- Making people local administrators on their own laptops "so things just work".
- Giving a service account domain administrator rights because it was faster than finding the exact permission.
- Granting access to a named person instead of a group, which leaves no trace when that person moves.
- Never reviewing access, so former project permissions stay forever.

### Key terms
- **Least privilege**: the minimum access needed to do a job.
- **RBAC**: permissions assigned through roles.
- **ABAC**: decisions based on attributes and context.
- **PAM**: controls and monitoring for privileged accounts.
- **Privilege creep**: accumulated access a person no longer needs.

## Lesson 5: Single sign-on and federation basics

Single sign-on (SSO) lets a user authenticate once and reach many applications. It reduces password sprawl and gives the organisation one place to enforce MFA and disable access.

### Key ideas
- With SSO the user signs in to the **identity provider (IdP)**, and each application, called a **service provider (SP)** or relying party, trusts the IdP's answer instead of holding its own password.
- **Federation** extends that trust across organisations or domains, so a partner's staff can sign in to your application using their own employer's IdP.
- Common standards: **SAML 2.0** (XML-based assertions, widely used for enterprise web applications), **OpenID Connect (OIDC)** (an identity layer on top of OAuth 2.0, common for modern web and mobile apps) and **OAuth 2.0**. OAuth 2.0 is about **delegated authorisation**, letting an app act on your behalf with limited scope, not about proving who you are. Do not describe it as an authentication protocol on its own.
- In **Kerberos** (used by Active Directory) a user receives tickets from a central authority after logging on, which gives SSO inside a Windows domain.
- Benefits: fewer passwords, central MFA and conditional access, quick account removal at leaving time, and one set of sign-in logs.
- Risks: the IdP becomes a single point of failure and a high-value target. If an attacker compromises it, or a user account with weak MFA, every connected application is exposed. Attacks include stolen session tokens, forged SAML assertions after the signing key is stolen, and **OAuth consent phishing**, where a user is tricked into granting a malicious app access.
- Defences: protect IdP admin accounts with phishing-resistant MFA, monitor IdP logs, restrict which apps users may consent to, keep signing keys protected and rotated, and keep a tested fallback for IdP outages.

### In practice
- A typical SAML login: the user opens the application, the application redirects to the IdP, the user authenticates there (with MFA), and the IdP sends a signed assertion back, which the application verifies.
- In an incident where an account is compromised, disabling the account at the IdP and revoking its active sessions and tokens cuts off every connected application at once. Only disabling the password is not enough if tokens are still valid.
- Review the list of applications that users have granted access to in your IdP regularly, and remove ones nobody recognises.

### Common mistakes
- Leaving local application accounts enabled beside SSO, which gives attackers a side door that skips MFA.
- Weak MFA on the IdP because "it is just one login".
- Confusing OAuth with authentication.
- Forgetting to revoke sessions after a password reset.

### Key terms
- **SSO**: signing in once to reach many applications.
- **Identity provider (IdP)**: the service that authenticates users and vouches for them.
- **Federation**: trust between separate organisations' identity systems.
- **SAML, OIDC, OAuth 2.0**: standards for sharing authentication or delegated access.
- **Session token**: proof of a completed login that an application accepts for a period.
