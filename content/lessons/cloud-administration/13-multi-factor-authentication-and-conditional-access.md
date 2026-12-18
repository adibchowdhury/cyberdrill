# Module 13: MFA and Conditional Access

A password is the weakest lock on a cloud account. The sign-in page is on the public internet, so anyone in the world can try to guess, steal or buy a password. This module covers why passwords alone fail, which multi-factor authentication (MFA) methods are strongest, how Conditional Access decides when to ask for more proof, how passwordless sign-in works, and how to roll all of it out without locking out your own staff. Examples use Microsoft Entra ID, and the ideas apply to AWS and other providers too.

## Lesson 1: Why passwords alone fail

Before you can justify MFA to a manager, you need to explain what goes wrong without it.

### Key ideas
- **Phishing** tricks a person into typing their password into a fake sign-in page. The attacker then has a working password.
- **Password spray** tries a few common passwords against many accounts, so it avoids account lockouts. **Credential stuffing** tries passwords leaked from other websites, relying on reuse.
- A leaked or guessed password works from anywhere in the world, unless something else is checked.
- **MFA** requires two or more kinds of proof: something you **know** (a password), something you **have** (a phone or key) and something you **are** (a fingerprint or face).
- MFA stops most account takeovers where the attacker only has the password. It does not stop every attack, which is why method choice matters (Lesson 2).
- Administrator accounts are the most valuable targets, because one stolen admin sign-in can change everything in a tenant or subscription.
- Microsoft has been requiring MFA for sign-ins to the Azure portal and, in later phases, to command-line and automation tools. Check Microsoft's current announcements for the schedule that applies to your tenants.
- Cloud sign-in pages are public, so there is no office network to hide behind. Identity is the new perimeter.

### In practice
- A user receives an email that looks like a Microsoft sign-in and types their password. With MFA on, the attacker still needs a second factor and the sign-in is stopped or the user gets an unexpected prompt they can report.
- Turn on the baseline protection for a new tenant. **Security defaults** are a free set of settings that require MFA registration, require MFA for administrators and block legacy authentication.
- Look at the sign-in logs for repeated failures from many accounts, which can point to spraying. The logs are in the Entra admin center under Monitoring and health, then Sign-in logs.

### Common mistakes
- Believing a long password is enough on its own.
- Protecting ordinary users with MFA and leaving admin accounts exempt.
- Reusing the same password on work and personal accounts.
- Approving a sign-in prompt the user did not start, because they want it to stop.

### Key terms
- **MFA**: multi-factor authentication, proving identity with two or more kinds of factor.
- **Phishing**: tricking someone into giving up credentials.
- **Password spray**: trying a few common passwords against many accounts.
- **Security defaults**: Microsoft's free baseline identity protections for a tenant.

## Lesson 2: MFA methods and which are strongest

Not all second factors are equal. Choosing methods is a balance between security, cost and how easily people can use them.

### Key ideas
- **Phishing-resistant methods** are the strongest. These include **FIDO2 security keys**, **passkeys**, **Windows Hello for Business** and **certificate-based authentication**. They are tied to the real sign-in site, so a fake page cannot capture them.
- **Microsoft Authenticator** is a strong and common choice. It can send a push notification, and it uses **number matching**, where the user types a number shown on the sign-in screen. This makes blind approval of a prompt much harder.
- **Software and hardware OATH tokens** produce a time-based six-digit code. They are better than SMS and work without a signal, but a code can still be phished.
- **SMS and voice calls** are the weakest. A phone number can be hijacked by SIM swapping, and codes can be intercepted. Use them only as a fallback.
- Users register their methods at a **combined registration** page, `aka.ms/mysecurityinfo`, and should register more than one so a lost phone does not lock them out.
- **Authentication strengths** in Entra let a Conditional Access policy demand a class of method. The built-in strengths are **Multifactor authentication**, **Passwordless MFA** and **Phishing-resistant MFA**.
- Administrators and anyone with access to sensitive data should move toward phishing-resistant methods.
- AWS offers similar choices: virtual authenticator apps, FIDO security keys and passkeys.

### In practice
- A small company starts with the Authenticator app for everyone, and issues FIDO2 security keys to its administrators.
- A site with weak phone coverage uses hardware tokens or Authenticator, rather than SMS.
- Check what a user has registered, in the Entra admin center under Users, then the user, then Authentication methods. You can also list methods with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All"
Get-MgUserAuthenticationMethod -UserId ana.silva@contoso.com
```

- Tell users never to approve a prompt they did not start, and who to contact when one appears.

### Common mistakes
- Treating SMS as equal to an authenticator app or a security key.
- Letting users register only one method, with no backup.
- Choosing a method that your staff cannot use, such as phone-only MFA for a team who cannot carry phones into the work area.
- Ignoring prompts users report as unexpected.

### Key terms
- **FIDO2 security key**: a hardware device that proves identity and resists phishing.
- **Passkey**: a phishing-resistant sign-in credential stored on a device or security key.
- **Number matching**: a prompt that requires typing a number shown on the sign-in screen.
- **Authentication strength**: a Conditional Access setting that requires a class of MFA method.

## Lesson 3: Conditional access policies

MFA on every sign-in is safe but annoying. Conditional Access is the rules engine that asks for more proof only when it should.

### Key ideas
- **Conditional Access** evaluates signals at sign-in and then decides what to do. It requires **Microsoft Entra ID P1** or higher.
- A policy has **assignments** (who and what the policy covers) and **access controls** (what it requires).
- Assignments include **users and groups** (or roles), **target resources** (such as all apps or just the Azure management apps) and **conditions** such as location, device platform, client app and sign-in risk.
- A **grant control** can block access, or allow it only if the user completes MFA, uses a compliant or hybrid-joined device, or meets an authentication strength.
- **Named locations** are IP ranges or countries you define, for example the office network, or countries you never expect sign-ins from. They can be marked as trusted.
- **Report-only mode** logs what a policy would have done without enforcing it. Use it first.
- The **What If** tool shows which policies would apply to a given user and situation.
- Policies combine. When several apply to a sign-in, the user must meet all of their grant controls. A block policy wins over an allow.
- **Legacy authentication** protocols (such as POP, IMAP, older SMTP and old Office clients) cannot do MFA. Attackers use them to dodge MFA, so a policy that blocks legacy authentication is one of the most valuable you can make.
- You cannot use security defaults and Conditional Access together. Turn off security defaults before relying on your own policies.

### In practice
- A policy for administrators: users are directory roles, such as Global Administrator and User Administrator, target resources are all cloud apps, and the grant requires MFA.
- A policy that blocks sign-ins from countries where the company has no staff, using a named location.
- A policy that blocks legacy authentication for all users, after you check in the sign-in logs that nothing important still depends on it.
- Create each new policy in **report-only mode**, check the sign-in logs for the policy's results, and enable it when it affects only who you expect.
- List the policies in a tenant with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgIdentityConditionalAccessPolicy | Select-Object DisplayName, State
```

### Common mistakes
- Turning on a new policy for everyone without testing in report-only mode.
- Forgetting to exclude emergency access accounts, then locking out every administrator.
- Making a policy that targets "All users" and "All apps" with a block, and no exclusion.
- Assuming a policy applies when the license for it is missing.

### Key terms
- **Conditional Access**: the Entra ID rules engine that decides how to respond to a sign-in.
- **Named location**: an IP range or country defined for use in policies.
- **Report-only mode**: a state where a policy logs its effect without enforcing it.
- **Legacy authentication**: older protocols that cannot use MFA.

## Lesson 4: Passwordless sign-in

The best way to stop password attacks is to remove the password. Passwordless methods are both stronger and easier for users.

### Key ideas
- **Passwordless** sign-in replaces the password with something the user has and something they know or are, such as a key and a PIN, or a device and a fingerprint.
- The main options in Entra ID are **Windows Hello for Business**, **Microsoft Authenticator** in passwordless phone sign-in mode, **FIDO2 security keys** and **passkeys**.
- Windows Hello for Business ties sign-in to a device, with a PIN or biometrics that never leave that device.
- A passwordless sign-in is already multi-factor: the device or key is one factor, and the PIN or biometric unlocks it.
- A **Temporary Access Pass** is a time-limited code an administrator issues so a user can register their first passwordless method without a password.
- Moving to passwordless is a gradual process. Users keep their password for a time while their devices and applications catch up.
- Some older apps and systems still need passwords, so a fully passwordless estate takes planning.
- AWS and other providers support passkeys and security keys for the same reason.

### In practice
- Start with administrators, who get security keys. Next, roll out Windows Hello for Business to company laptops. Then offer Authenticator phone sign-in to people on mobile.
- Create a Temporary Access Pass for a new starter so that they register a key on their first day:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.ReadWrite.All"
New-MgUserAuthenticationTemporaryAccessPassMethod -UserId ana.silva@contoso.com
```

- Once most users are passwordless, a Conditional Access policy can require the **Passwordless MFA** or **Phishing-resistant MFA** authentication strength for sensitive roles.

### Common mistakes
- Issuing one security key per person, with no spare, so a lost key locks the user out.
- Switching off passwords before every important app is ready.
- Giving out a Temporary Access Pass over chat or an unverified phone call.
- Skipping user training, then flooding the help desk.

### Key terms
- **Passwordless**: signing in without a password, using a device or key that is protected by a PIN or biometric.
- **Windows Hello for Business**: Windows sign-in tied to a device and a PIN or biometric.
- **Temporary Access Pass**: a short-lived code for registering the first sign-in method.

## Lesson 5: Rolling out MFA without locking everyone out

A good policy can still cause an outage if rolled out badly. The last step is planning the change so that people can keep working and you can recover from mistakes.

### Key ideas
- **Start with administrators**, then widen to everyone. Admins carry the most risk, and a small group is easy to support.
- Make **two emergency access accounts** (also called break-glass accounts). They are cloud-only accounts, not tied to any person, with long random passwords that are stored securely offline. Exclude them from Conditional Access policies, and monitor and alert on any sign-in they make.
- Microsoft recommends phishing-resistant methods, such as a FIDO2 key, for emergency accounts where possible.
- **Pilot first.** Apply the policy to a small group in report-only mode, then enforce it for the pilot, then widen the scope in stages.
- **Communicate before the change.** Tell users what is changing, when, why, how to register and who to ask for help.
- Run a **registration campaign** before enforcement, so people have registered a method before they are asked to use one.
- Prepare a **help desk process**: how to verify a person who lost their phone, how to issue a Temporary Access Pass, and how to reset methods.
- Know your **rollback**. If a policy locks people out, someone with an excluded account can turn it off.
- Review the **sign-in logs** after each stage for failures and for the policy results.

### In practice
- A rollout plan for a 200-person company:
  1. Create and test two emergency accounts, and exclude them from every policy.
  2. Create the policy for administrator roles in report-only mode and review a week of logs.
  3. Enforce for administrators, who have already registered security keys.
  4. Announce the change for all staff, with a registration deadline.
  5. Pilot the all-users policy with the IT team, then with one department, then with everyone.
  6. Block legacy authentication once the logs show nothing important uses it.
- Write the rollout steps in a change ticket with the date, scope, exclusions, testing results and rollback.
- Test an emergency account sign-in every few months, and alert on its use.

### Common mistakes
- Excluding no accounts, then having no way in once a policy goes wrong.
- Excluding too many, leaving a large gap in protection.
- Enforcing on Friday afternoon with no help desk cover.
- Never testing the emergency accounts, so they fail when needed.
- Forgetting service accounts and automation that cannot answer an MFA prompt.

### Key terms
- **Emergency access account**: a protected account that stays outside Conditional Access, used only if normal admin access fails.
- **Pilot**: a trial of a change on a small group before everyone.
- **Registration campaign**: a push to get users to enrol their MFA methods before enforcement.
- **Rollback**: the planned way to undo a change.

## Lesson 6: Authentication strengths and phishing-resistant MFA

Not every MFA method stops the same attacks. Attackers now run fake sign-in pages that relay a user's password and one-time code to the real site in real time. Authentication strengths let you require methods that these attacks cannot beat.

### Key ideas
- **Adversary-in-the-middle (AiTM) phishing** puts a proxy between the user and the real sign-in page. The user enters a password and a code, the proxy passes both along, and the attacker captures the session. Codes from text messages, phone calls and authenticator apps can be relayed this way.
- **Phishing-resistant** methods tie the sign-in to the real website address, so a fake site gets nothing usable. FIDO2 security keys, passkeys, Windows Hello for Business and certificate-based authentication fall in this group.
- An **authentication strength** in Microsoft Entra Conditional Access is a named set of allowed methods. Instead of "require MFA", a policy says "require this strength".
- Entra ID includes three built-in strengths: **Multifactor authentication**, **Passwordless MFA** and **Phishing-resistant MFA**. Administrators can also create custom strengths with an exact list of methods.
- In a policy, the grant control **Require authentication strength** takes the place of **Require multifactor authentication**. You choose one or the other.
- Match the strength to the risk. Phishing-resistant MFA suits administrators and other privileged roles first, because they are the targets that matter most. Regular users may stay on standard MFA while they move toward passwordless.
- A user can only meet a strength with a method they have registered. Check registration before enforcing, or users will be blocked with no way to proceed.
- Keep the emergency access accounts from lesson 5 excluded from the policy, with their own protection and monitoring, so a mistake cannot lock out every administrator.
- AWS supports the same idea: IAM and the root user can use passkeys and FIDO security keys as MFA devices, which resist phishing in the same way.

### In practice
- A company has had a close call with a phishing site. The administrator creates a Conditional Access policy for the Global Administrator and other admin roles that requires the **Phishing-resistant MFA** strength, set to **Report-only** first to see who would fail.
- Read the policy results in the sign-in logs, issue FIDO2 keys or Windows Hello for Business to the people who would be blocked, then switch the policy to **On**.
- List the strengths available in the tenant:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgPolicyAuthenticationStrengthPolicy | Select-Object DisplayName, PolicyType
```

- Check which methods a user has registered before including them in a strict policy:

```powershell
Get-MgUserAuthenticationMethod -UserId ana.silva@contoso.com
```

### Common mistakes
- Treating all MFA as equal and leaving administrators on text message codes.
- Enforcing a strict strength before users have registered a method that meets it.
- Setting the policy to On with no report-only period.
- Forgetting a spare key, so a lost security key locks the user out.
- Excluding the emergency access accounts and then never testing them.

### Key terms
- **Phishing-resistant MFA**: authentication that cannot be relayed through a fake site because it is bound to the real site's address.
- **Authentication strength**: a named set of allowed sign-in methods used in a Conditional Access grant control.
- **Adversary-in-the-middle (AiTM)**: an attack where a proxy relays a user's sign-in to the real service and captures the session.
- **Passkey**: a phishing-resistant sign-in credential, based on FIDO standards, stored on a device or security key.
- **Report-only mode**: a Conditional Access setting that logs what a policy would do without enforcing it.
