# Module 13: MFA and Conditional Access

A password is the weakest lock on a cloud account. The sign-in page is on the public internet, so anyone in the world can try to guess, steal or buy a password. This module covers why passwords alone fail, which multi-factor authentication (MFA) methods are strongest, how Conditional Access decides when to ask for more proof, how passwordless sign-in works, and how to roll all of it out without locking out your own staff. Examples use Microsoft Entra ID, and the ideas apply to AWS and other providers too.

## Lesson 1: Why passwords alone fail

Ana Silva works in finance at Contoso, a company that keeps its email, files and Azure resources behind one Microsoft Entra ID account per person. One morning she receives an email that looks like a Microsoft security notice, clicks the link, and types her password into a page that looks exactly like the real sign-in. By lunchtime someone she has never met is reading her mailbox. Nothing was hacked in the technical sense: she handed over the key herself. This lesson explains how passwords get into the wrong hands, and why asking for a second proof of identity stops most of these attacks. By the end you should be able to explain to a manager why MFA is worth the small inconvenience.

### Why a cloud sign-in page is exposed

Think about how an office used to be protected. The file server sat in a locked room, behind a firewall, on a network that only worked from inside the building. Guessing a password was pointless if you could not even reach the sign-in screen. Cloud services work differently. Contoso's sign-in page for Microsoft 365 and the Azure portal has to be reachable from a home laptop, a hotel and a phone on mobile data, so it is reachable from everywhere, including from an attacker's computer. There is no building to stand outside. For that reason people say that in the cloud **identity is the new perimeter**: the account and the proof that you own it are the main thing standing between an attacker and your data.

That makes the password a very exposed thing to rely on. A password is a **shared secret**: both you and the service know it, and anyone else who learns it can use it from any country at any hour, with nothing in the sign-in to show that it is not you.

### How passwords get stolen or guessed

Attackers use a few well-known methods, and it helps to know each by name because they show up in security reports and in the sign-in logs you will read later in the path.

**Phishing** is what happened to Ana. The attacker sends a message that persuades a person to type credentials into a page the attacker controls. The page can be a perfect copy, because copying a web page is easy. The attacker then has a password that works.

**Password spray** turns the usual guessing attack upside down. Instead of trying thousands of passwords against one account, which triggers a lockout, the attacker tries a handful of very common passwords such as `Summer2026!` against thousands of accounts. Each account sees only one or two failed attempts, so nothing locks, and with enough accounts a few of them use a weak password.

**Credential stuffing** relies on reuse. When a website that is unrelated to your employer is breached, its list of email addresses and passwords is sold or published. Attackers try each pair against well-known services such as Microsoft 365. If Ana used the same password for a shopping site and for her work account, the shopping site's breach has become Contoso's breach.

Every one of these ends the same way: the attacker has a valid password, and a valid password is accepted from anywhere.

### What multi-factor authentication adds

**Multi-factor authentication**, or MFA, asks for proof from more than one category. There are three categories, called factors. Something you **know** is a password or PIN. Something you **have** is a phone, a hardware security key or a smart card. Something you **are** is a fingerprint or a face. A password plus a code from your phone uses two different categories, so a thief who has only the password still cannot sign in. Two passwords would not count, because both are things you know and both can be stolen in the same way.

Return to Ana. With MFA turned on, the attacker who typed her stolen password into the real Microsoft sign-in page is then asked for a second proof. The attacker does not have her phone. Either the sign-in fails, or Ana receives a prompt on her phone for a sign-in she did not start, which is a clear signal that her password has leaked and she should report it. Microsoft has published figures claiming that MFA blocks the large majority of account-takeover attempts, and the practical point is simple: attackers who only have a password are stopped.

MFA is not magic. Some methods can still be tricked, and the next lessons cover which ones. But the difference between "a password is enough" and "a password is not enough" is the biggest single security improvement most organizations can make to cloud sign-in.

### Who needs it most

Not every account carries equal risk. A stolen password for a user who can read one shared folder is bad. A stolen password for a **Global Administrator**, the Entra role that can change anything in the tenant, is a disaster: the attacker can create new accounts, change policies and read almost everything. Administrator accounts are therefore the first accounts you protect, and they are protected most strongly. Microsoft has also made MFA mandatory for Azure sign-ins in two phases. The first phase covers the Azure portal, the Microsoft Entra admin center and the Intune admin center. The second phase, which began on 1 October 2025, covers Azure CLI, Azure PowerShell, the Azure mobile app, infrastructure as code tools and REST API calls that create, update or delete resources. Read operations do not require MFA. So even an organization that has done nothing will be asked to use it, and scripts that sign in as an ordinary user account can stop working. Check Microsoft's current guidance for the dates that apply to your tenants, because an administrator can request a postponement.

A new tenant starts with a free baseline called **security defaults**. When they are on, all users must register for MFA (using the Microsoft Authenticator app), administrators must complete MFA every time they sign in, anyone using the Azure portal, the Entra admin center, Azure PowerShell or Azure CLI must complete MFA, and legacy authentication (older sign-in protocols that cannot ask for a second factor) is blocked. Device code flow, a sign-in method for devices without a keyboard that attackers abuse in phishing, is blocked too. For a small organization with no other policies, security defaults are the right first step.

### In practice

- Ana's company is new to Microsoft 365. The administrator checks that security defaults are on in the Entra admin center under Entra ID, then Overview, then Properties, then Manage security defaults.
- A user reports a sign-in prompt on their phone that they did not start. Treat it as a leaked password: reset the password, revoke the user's sessions and review recent sign-ins.
- Look for password spray in the sign-in logs. In the Entra admin center, open Monitoring & health, then Sign-in logs, filter to failures, and look for the same error code across many different users from one IP address.

### Common mistakes

- Believing a long, complex password is enough on its own. A phished password is stolen regardless of its length.
- Protecting ordinary users with MFA and leaving administrators exempt "because they are busy".
- Reusing one password on work and personal accounts, which makes credential stuffing work.
- Approving a sign-in prompt the user did not start, just to make the notifications stop.

### Key ideas

- A password is a shared secret that works from anywhere, so a stolen one is as good as the real thing.
- Phishing, password spray and credential stuffing are the common ways passwords are obtained.
- MFA combines different categories of proof: something you know, have or are.
- Administrator accounts need MFA first because one stolen admin sign-in can change everything.
- Security defaults are a free baseline that requires MFA registration and blocks legacy authentication.

### Key terms

- **MFA**: multi-factor authentication, proving identity with two or more kinds of factor.
- **Phishing**: tricking someone into giving up credentials, usually on a fake sign-in page.
- **Password spray**: trying a few common passwords against many accounts to avoid lockouts.
- **Credential stuffing**: trying passwords leaked from other websites against a service, relying on reuse.
- **Security defaults**: Microsoft's free baseline identity protections for a tenant.

## Lesson 2: MFA methods and which are strongest

Once a company decides to use MFA, the next question is which kind. Entra ID offers a long menu: text messages, phone calls, an authenticator app, hardware codes, security keys and more. They are not equal. Some stop almost every attack and some can be talked around. This lesson explains how each common method works, where it is weak, and how to choose a sensible mix. By the end you should be able to rank the methods, say why, and tell a user which ones to register.

### Codes that can be typed into a fake page

Start with the weakest group, because that is where most people begin. A **text message** sends a six-digit code to the user's phone number, and a **voice call** reads it out. They are easy to set up and everyone has a phone, which is why they became popular. The weakness is that the code travels over the phone network. An attacker can persuade a mobile carrier to move a victim's number onto a new SIM card, a trick called **SIM swapping**, and then receives the codes. Messages can also be intercepted. More importantly for the later lessons, the code is a string the user types into whatever page asks for it. If the page is a fake, the user types it into the fake. These methods are better than nothing, and Microsoft supports them, but treat them as a fallback.

An **OATH token** is a step up. OATH is an open standard for one-time codes that change every 30 seconds. The code comes from a hardware token on a keyring or from a software token in an app, and it is calculated from a secret stored in the token and the current time, so it needs no phone signal. It cannot be intercepted on the phone network. It can still be phished, because the user can still type it into a fake page.

### Push approval and number matching

The **Microsoft Authenticator** app on a phone can show an approve or deny prompt, called a **push notification**. Approving with one tap is quick, but it caused a problem: attackers who already had a password sent prompt after prompt, hoping a tired user would tap Approve just to stop the noise. This is called MFA fatigue or prompt bombing. To defend against it, Authenticator uses **number matching**. The sign-in screen shows a two-digit number, and the user must type that number into the app to approve. A prompt the user did not start has no number on any screen in front of them, so they cannot approve it by accident. Authenticator can also show the application and the approximate location of the sign-in so the user can see something looks wrong.

This is a strong, common and inexpensive choice for ordinary users, though an attacker who relays the whole sign-in in real time, which Lesson 6 explains, can still trick a user into entering the number.

### Methods that cannot be given away

The strongest group is called **phishing-resistant**. What these have in common is that the proof is tied to the real website's address. A **FIDO2 security key** is a small hardware device, usually plugged into USB or tapped over NFC, that holds a private key. When you sign in, the website sends a challenge, and the key signs it, but only after checking that the website's domain matches the one it was registered for. A fake page on `contoso-login.example` is a different domain, so the key has nothing to sign for it. There is no code for the user to type, so there is nothing to be tricked into handing over.

A **passkey** works on the same FIDO2 idea, but the private key can live on a phone or computer, unlocked by a fingerprint, face or PIN, rather than on a separate key. **Windows Hello for Business** gives a Windows PC the same property: the PC itself holds the key, unlocked by a PIN or biometric. **Certificate-based authentication** uses a certificate on a smart card or device in the same spirit. Each is tied to the real site, which is why security teams push administrators toward them.

### Choosing a mix

No single method suits every user, so organizations pick a baseline and a stronger tier. A sensible plan for Contoso looks like this. Everyone gets Microsoft Authenticator with number matching as the baseline. Administrators and people with access to sensitive finance data get FIDO2 security keys or Windows Hello for Business. Text messages remain available only as a backup for the few users with no smartphone, and are scheduled to be removed later. A site where phones are not allowed on the floor uses hardware tokens or security keys instead.

Users register their methods themselves on the **combined registration** page at `https://mysignins.microsoft.com/security-info`. They should register at least two. A person with only one method who loses their phone is locked out and needs the help desk to recover.

| Method | How it works | Can be relayed through a fake site? | Typical use |
| --- | --- | --- | --- |
| Text message or voice call | Code sent over the phone network | Yes, and the number can be hijacked | Fallback only |
| OATH code (app or hardware) | Time-based code, no network needed | Yes | Offline users |
| Authenticator push with number matching | Approve after typing a shown number | Partly: a relay can still trick the user | Baseline for most users |
| FIDO2 key, passkey, Windows Hello for Business | Private key signs a challenge for the real site | No | Administrators, sensitive roles |

AWS offers the same families for its own sign-in: virtual authenticator apps, hardware tokens, and FIDO security keys and passkeys.

### In practice

- Contoso starts with Authenticator for everyone and buys FIDO2 keys for its six administrators, two each, so one can be a spare.
- To check what a user has registered, open the Entra admin center, go to Users, select the user, then Authentication methods. You can also list methods with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All"
Get-MgUserAuthenticationMethod -UserId ana.silva@contoso.com
```

The output is a list of method objects, such as a password method, a Microsoft Authenticator method and a FIDO2 method. If the list shows only a password and a phone number, the account is protected only by a weak method.

- Tell users never to approve a prompt they did not start, and who to contact when one appears.

### Common mistakes

- Treating SMS as equal to an authenticator app or a security key.
- Letting users register only one method, with no backup.
- Choosing a method your staff cannot use, such as phone-only MFA for a team who cannot carry phones into the work area.
- Ignoring prompts users report as unexpected.

### Key ideas

- Methods differ in strength. Text messages and voice calls are weakest, OATH codes and push with number matching are in the middle, and FIDO2 keys, passkeys and Windows Hello for Business are strongest.
- Phishing-resistant methods are tied to the real site's address, so a fake page gets nothing.
- Number matching defeats prompt bombing because the user must type a number only the real sign-in shows.
- Users should register at least two methods at `https://mysignins.microsoft.com/security-info`.
- Use a stronger tier for administrators and sensitive roles.

### Key terms

- **OATH token**: a device or app that produces a time-based one-time code.
- **Number matching**: a prompt that requires typing a number shown on the sign-in screen.
- **FIDO2 security key**: a hardware device that signs a challenge for the real site and resists phishing.
- **Passkey**: a phishing-resistant sign-in credential stored on a device or security key.
- **SIM swapping**: moving a victim's phone number to an attacker's SIM card to receive their codes.

## Lesson 3: Conditional Access policies

Asking for MFA on every single sign-in is safe, but it is also tiresome. A user in the office, on a company laptop, signing in for the fifth time that day does not present the same risk as someone signing in from another continent on a phone nobody has seen before. Conditional Access is the rules engine in Microsoft Entra ID that lets you treat those two situations differently. You describe a situation and say what the user must do, and Entra applies the rule at every sign-in. By the end of this lesson you should be able to read a policy, build a simple one, and test it safely.

### How a policy is built

Conditional Access is often described as a set of "if this, then that" statements. Each **policy** has two halves. The first half decides when the policy applies, which Microsoft calls **assignments**. The second half decides what happens, called **access controls**.

Assignments have three parts. **Users** is who the policy covers: all users, chosen groups, or directory roles such as Global Administrator, and also who is excluded. **Target resources** is what they are trying to reach: all cloud apps, or particular ones such as the Azure management apps. **Conditions** are extra tests, such as the user's location, the device platform, the client app being used, or the sign-in risk that Microsoft's own detection assigns (risk-based conditions need Microsoft Entra ID P2, which includes ID Protection).

Access controls come in two kinds. A **grant** control says what the user must do to get in. The strictest grant is block. Others allow access only if the user completes MFA, or uses a device that is marked compliant by your device management, or is joined to your on-premises directory, or meets an authentication strength. A **session** control limits what the user can do after signing in, such as shortening how long a session lasts.

Here is a policy for Contoso written as a sentence: if the user holds an administrator role, and the target is any cloud app, then require MFA. That sentence is the policy.

### When the policy is checked

Conditional Access does not replace the password check. It runs after the first step. The user supplies their username and password, Entra ID confirms them, and then Entra evaluates every policy in the tenant against the facts of that sign-in. This is why Conditional Access is described as using **signals**: who is signing in, from which location and device, on which application. The policies that match are combined. If more than one applies, the user has to satisfy all of their grant controls, and a block always wins over an allow. Policies that do not match are ignored. Conditional Access requires at least **Microsoft Entra ID P1** licensing for the users it covers, so check the license before you plan a policy and wonder why it does nothing.

### Named locations and the most useful policies

A **named location** is a list of IP address ranges or countries you define once and reuse. Contoso might create one called "Head office" with its office public IP range and mark it trusted, and another called "Countries with no staff" listing countries where nobody works. A policy can then block sign-ins from the second list, or ask for MFA only when the sign-in is not from the first.

Three policies are worth building in almost every tenant. The first requires MFA for all administrator roles. The second requires MFA for all users on all cloud apps. The third blocks **legacy authentication**. Legacy authentication means older protocols such as POP, IMAP, older SMTP and old Office clients, which send only a username and password and have no way to ask for a second factor. An attacker who has a password can use a legacy protocol to sign in and skip MFA entirely, so a block policy for legacy authentication closes one of the biggest gaps. Before enforcing it, check the sign-in logs for the client app type to be sure no important printer or old application still depends on it.

Security defaults and Conditional Access cannot be used together. When you start writing your own policies, turn security defaults off, and only after your policies provide at least the same protection.

### Testing before you enforce

A badly written policy can block an entire company, so Entra gives you safe ways to test. **Report-only mode** evaluates the policy at every sign-in and records in the sign-in log what it would have done, but does not enforce it. After a few days you can see exactly which users would have been blocked or prompted. The **What If** tool lets you pick a user, an app and a situation and shows which policies would apply and what they would require, without anyone signing in. A new policy should spend time in report-only mode and be turned on only when the logs show it affects only the people you expect.

### In practice

- Administrator policy: users are directory roles (Global Administrator, User Administrator and the other privileged roles), target resources are all cloud apps, and the grant requires MFA. Exclude your emergency access accounts.
- Country block: users are all users, the condition is a location in "Countries with no staff", and the grant is block.
- Legacy authentication block: users are all users, the condition's client apps are the legacy types, and the grant is block. Use report-only mode first.
- List the policies in a tenant and their states with Microsoft Graph PowerShell:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgIdentityConditionalAccessPolicy | Select-Object DisplayName, State
```

The State column is `enabled`, `disabled` or `enabledForReportingButNotEnforced`, the last of which is report-only.

### Common mistakes

- Turning on a new policy for everyone without testing in report-only mode.
- Forgetting to exclude emergency access accounts, then locking out every administrator.
- Writing a block policy for All users and All apps with no exclusions.
- Assuming a policy applies when the license for it is missing.

### Key ideas

- A Conditional Access policy has assignments (who, what, under which conditions) and access controls (grant or session).
- Policies run after the password is verified, and when several apply, the user must meet all of their grants and a block wins.
- Named locations let policies treat the office and unexpected countries differently.
- Blocking legacy authentication closes the route attackers use to skip MFA.
- Test in report-only mode and with What If before enforcing.

### Key terms

- **Conditional Access**: the Entra ID rules engine that decides how to respond to a sign-in.
- **Grant control**: the requirement a policy sets for access, such as block or require MFA.
- **Named location**: an IP range or country defined for use in policies.
- **Report-only mode**: a state where a policy logs its effect without enforcing it.
- **Legacy authentication**: older protocols that cannot use MFA.

## Lesson 4: Passwordless sign-in

Every MFA method so far adds something on top of a password. Passwordless takes the opposite approach: remove the password, because the password is the thing attackers steal, guess and reuse. This lesson explains how a sign-in can be secure without any password, which options Entra ID offers, and how a company moves toward it step by step. By the end you should understand why passwordless is both stronger and easier for users, and be able to plan the first stage of a rollout.

### Why removing the password helps

A password has three problems. People choose weak ones, people reuse them, and anyone who learns one can type it from anywhere. A passwordless sign-in has none of these. Instead of a shared secret that travels to the service, the user proves possession of something that stays on their own device, unlocked by a local check such as a PIN or fingerprint. There is nothing to phish, nothing to spray and nothing in a breach list.

The key idea is that passwordless is **already multi-factor**. A passkey on a laptop is something the user has, and the fingerprint or PIN that unlocks it is something they know or are. So a single gesture satisfies two factors. For users this is also faster than typing a long password and then waiting for a code.

### How the device holds a key

Passwordless methods are built on public key cryptography. When Ana registers a method, her device creates a **key pair**: a private key that never leaves the device, and a matching public key that is given to Entra ID. Later, to sign in, Entra ID sends a random challenge. The device signs it with the private key, after the local PIN or fingerprint unlocks the key, and sends back the signature. Entra ID checks it with the public key. The PIN or fingerprint is never sent anywhere; it only unlocks the key on that one device. This is why a stolen PIN is useless to an attacker who does not hold the device.

### The options in Entra ID

**Windows Hello for Business** ties a Windows PC to the user. The PC creates the key pair and protects it with a PIN or biometric, usually storing it in the PC's security chip. It suits company laptops and replaces the password at the Windows sign-in screen and for apps afterwards.

**Microsoft Authenticator** can be set up for **passwordless phone sign-in**. The user enters their username, sees a number on the sign-in screen, and approves in the app by matching that number and unlocking with a fingerprint or face. It suits people who sign in on shared or personal machines.

**FIDO2 security keys** are hardware keys with the key pair inside, used with a PIN or touch. They suit administrators, shared workstations and people whose phones cannot be used. **Passkeys** extend the same idea so the private key can live in an app on a phone or in a password manager rather than in a separate piece of hardware.

### Getting the first method registered

There is a chicken-and-egg problem. A new employee has no passwordless method yet, so how do they register one without a password? Entra ID answers this with the **Temporary Access Pass**. An administrator creates a time-limited code for the user, valid for a lifetime you choose, from 10 minutes up to 30 days (the default is one hour), and optionally usable only once. The user signs in with that code, registers a security key or sets up Windows Hello, and the pass expires. The pass is also the recovery route for someone who lost every method. Because it is itself a way in, hand it over only after checking who is asking, never in a public chat.

### Moving a company toward passwordless

Passwordless does not happen overnight, because old applications and some devices still expect a password. A realistic plan goes in stages. Administrators move first, with security keys. Company laptops follow with Windows Hello for Business. Staff with phones can then be offered Authenticator sign-in. Throughout, users keep a password as a fallback, which is gradually removed as devices and applications catch up. When most users have a phishing-resistant method, a Conditional Access policy can require the **Passwordless MFA** or **Phishing-resistant MFA** authentication strength for sensitive roles, which Lesson 6 covers.

AWS and other providers support passkeys and security keys for the same reasons.

### In practice

- A new accountant starts on Monday. The help desk creates a Temporary Access Pass and verifies the person by video call before giving the code. The new starter registers a security key and a second method on day one.
- The same pass can be created with PowerShell:

```powershell
Connect-MgGraph -Scopes "UserAuthenticationMethod.ReadWrite.All"
New-MgUserAuthenticationTemporaryAccessPassMethod -UserId ana.silva@contoso.com
```

The command returns the code and its lifetime. Pass it to the user by a verified channel and let it expire.

- Issue security keys in pairs: one in daily use, one in a safe place.

### Common mistakes

- Issuing one security key per person, with no spare, so a lost key locks the user out.
- Switching off passwords before every important app is ready.
- Giving out a Temporary Access Pass over chat or an unverified phone call.
- Skipping user training, then flooding the help desk.

### Key ideas

- Passwordless removes the shared secret, so there is nothing to phish, spray or reuse.
- A passwordless sign-in is already multi-factor: the device is one factor and the PIN or biometric is another.
- The device keeps a private key. Entra ID keeps the public key and checks a signed challenge.
- Windows Hello for Business, Authenticator phone sign-in, FIDO2 keys and passkeys are the main options.
- A Temporary Access Pass lets someone register their first method, and must be issued carefully.

### Key terms

- **Passwordless**: signing in without a password, using a device or key protected by a PIN or biometric.
- **Windows Hello for Business**: Windows sign-in tied to a device and a PIN or biometric.
- **Key pair**: a private key kept on the device and a public key held by the service.
- **Temporary Access Pass**: a short-lived code for registering the first sign-in method.

## Lesson 5: Rolling out MFA without locking everyone out

A good policy can still cause an outage if it is rolled out badly. Picture a Friday afternoon at Contoso: an administrator switches on a policy requiring MFA for everyone, and fifty people who never registered a method cannot sign in, including the administrator, who also needs a phone they have left at home. This lesson is about preventing that by planning the change in stages, keeping a way back in and giving people notice. By the end you should be able to write a rollout plan that a manager can approve.

### The way back in: emergency access accounts

Every plan starts with the question "what if we lock ourselves out?" The answer is **emergency access accounts**, also called break-glass accounts. These are cloud-only accounts, not tied to any person, whose single purpose is to get you back in when normal administrator access fails: a Conditional Access mistake, a failure of the MFA service, or the one person who held every admin role being unavailable.

Make at least two. Give each the Global Administrator role and store its credentials securely, for example a FIDO2 security key in a fireproof safe, with a second copy kept in a different location. Mandatory MFA applies to these accounts too, so Microsoft recommends registering a passkey (FIDO2), or a certificate if you already run a public key infrastructure. Use a different method from the one your ordinary administrators use, so one failure cannot take out both. Exclude the accounts from every Conditional Access policy that blocks or restricts sign-in, so a misconfigured policy cannot block them. Because they sit outside the normal protections, you should set up an alert for any sign-in they make. In normal life nobody uses them, so any sign-in at all deserves a look.

### Rolling out in stages

Roll out in widening rings rather than all at once. Start with administrators, because they are the highest risk and a small group that is easy to support. Then a pilot group, such as the IT team, then one department, then everybody. At each ring, first set the policy to report-only and read the sign-in logs for users who would have been blocked. Fix those cases, then enforce for that ring only. A policy that fails for five people in the pilot is a small problem. The same failure on the whole company is an outage.

Before enforcement, run a **registration campaign**. The users have to register a method before a policy requires one, or they will meet the requirement at the sign-in screen with no way to satisfy it. Entra ID can prompt users at sign-in to register, and you can send reminders with a deadline.

### What an outage would look like

It helps to picture the failure so you can recognise it. If a policy requires MFA and a user has no registered method, Entra ID does not simply let them in. It sends them into the registration flow, and if registration itself is blocked by the same policy, they are stuck in a loop. Another case is an excluded group that is accidentally empty, so the policy you meant to skip for emergency accounts applies to them as well. A third is a policy that requires a compliant device when half the staff are on personal phones that are not enrolled in device management. In all three, the symptom is the same: people report that they cannot sign in, and the sign-in log shows a Conditional Access failure with the policy name. Knowing that the log names the policy that blocked a sign-in is what turns a panic into a five-minute fix.

### Communication and the help desk

People accept change they understand. Tell staff what is changing, on what date, why, how to register, and who to contact for help. Include screenshots, because most people will follow pictures better than a policy document.

Prepare the help desk before the day. They need a process for the questions that will come: how to verify that someone who has lost their phone is who they claim to be, when to issue a Temporary Access Pass, and how to reset a user's registered methods. Schedule enforcement for early in the week, with help desk cover, never late on Friday.

### Services, rollback and review

Check for accounts that cannot answer an MFA prompt. Service accounts, scheduled scripts and applications that sign in as a user will fail the moment MFA is required. Find them in the sign-in logs before you enforce, then move them to a better design such as the managed identities and service principals taught in Module 14.

Decide your **rollback** in advance. If a policy locks people out, an emergency account holder can sign in and set the policy to off or report-only, which restores access in minutes. After each stage, review the sign-in logs for failures and for the policy results, then record what you found.

### In practice

A rollout plan for a 200-person company:

1. Create and test two emergency access accounts, exclude them from every policy and create an alert for their sign-in.
2. Create the administrator policy in report-only mode and review a week of logs.
3. Enforce for administrators, who have already registered security keys.
4. Announce the change to all staff with a registration deadline and a how-to guide.
5. Pilot the all-users policy with the IT team, then one department, then everyone.
6. Block legacy authentication once the logs show nothing important uses it.

Write each stage in a change ticket with the date, scope, exclusions, test results and rollback. Test each emergency account sign-in at least every 90 days, and confirm the alert fires.

### Common mistakes

- Excluding no accounts, then having no way in once a policy goes wrong.
- Excluding too many accounts, leaving a large gap in protection.
- Enforcing on Friday afternoon with no help desk cover.
- Never testing the emergency accounts, so they fail when needed.
- Forgetting service accounts and automation that cannot answer an MFA prompt.

### Key ideas

- Create at least two emergency access accounts, excluded from policies, monitored and tested.
- Roll out in rings: administrators, a pilot, a department, everyone, using report-only mode at each step.
- Run a registration campaign before enforcement so users already have a method.
- Brief the users and prepare the help desk before the change, and avoid Friday enforcement.
- Find service accounts and automation that cannot answer a prompt, and plan a rollback.

### Key terms

- **Emergency access account**: a protected account that stays outside Conditional Access, used only if normal admin access fails.
- **Pilot**: a trial of a change on a small group before everyone.
- **Registration campaign**: a push to get users to enrol their MFA methods before enforcement.
- **Rollback**: the planned way to undo a change.

## Lesson 6: Authentication strengths and phishing-resistant MFA

Contoso has switched on MFA for everyone, and then a user is compromised anyway. The user typed a password and a code from an authenticator app, exactly as they were told, on a page that looked right. The page was a trap. This lesson explains how an attacker can defeat some kinds of MFA, and how authentication strengths let a Conditional Access policy demand only the methods that cannot be defeated that way. By the end you should be able to write a policy that requires phishing-resistant MFA for administrators.

### How an attacker beats ordinary MFA

The attack is called **adversary-in-the-middle**, or AiTM. The attacker runs a server that sits between the victim and the real Microsoft sign-in page. The victim clicks a phishing link and sees a page that is actually the real sign-in, relayed through the attacker's server. They type their username and password, and the attacker's server passes these to Microsoft in real time. Microsoft asks for MFA, the server passes that prompt to the victim, the victim types the code, and the server passes the code on. Microsoft is happy and issues a session to the attacker's server, which keeps it. The attacker has not broken MFA. They have simply let the victim do it for them. After that, the stolen session lets the attacker act as the user without any further sign-in.

Any method where the user types or approves something that can be passed along is open to this. That includes text message codes, voice calls and authenticator app codes, and push approval with number matching can be relayed too, if the victim enters the number the attacker's page shows.

### Why phishing-resistant methods are different

The methods from Lesson 2 with the label **phishing-resistant** break this attack because the proof is bound to the real website's address. With a FIDO2 key or passkey, the browser tells the key which domain is asking for the signature. If the page is the attacker's server on a different domain, the key either has no credential for that domain or signs a challenge that real Microsoft will never accept. Windows Hello for Business and certificate-based authentication work in a similar way. The user cannot be talked into handing anything over, because there is nothing to hand over.

### Authentication strengths

Until now, the grant control "require multifactor authentication" accepted any registered MFA method. A weak method and a strong one satisfied it equally. An **authentication strength** fixes this. It is a named set of allowed sign-in methods that you choose in a policy's grant control, replacing "Require multifactor authentication" with "Require authentication strength". A policy now says not just that MFA is needed, but which kind.

Entra ID includes three built-in strengths. **Multifactor authentication** allows any of the usual two-factor combinations, including a password with an authenticator code. **Passwordless MFA** allows only passwordless methods such as Windows Hello for Business, Authenticator phone sign-in, FIDO2 keys and passkeys. **Phishing-resistant MFA** is the strictest, allowing only methods such as Windows Hello for Business, FIDO2 keys and certificate-based authentication. You can also create a custom strength that lists exactly the methods you accept.

### Matching strength to risk

Do not apply the strictest strength to everyone on day one. A strong policy is only useful if people can satisfy it. A user can meet a strength only with a method they have registered, so a policy demanding phishing-resistant MFA from someone with only an authenticator app leaves them stuck at the sign-in screen. The usual order is to put administrators and other privileged roles first, because their accounts do the most damage when stolen, and to give them keys. Regular users stay on standard MFA while they move toward passwordless, and a stronger strength reaches them later.

The checks from Lesson 5 apply again: check registration before you enforce, start in report-only mode, and keep the emergency access accounts out of the policy so one error cannot lock out every administrator.

### Reading the result in the sign-in log

When a policy runs, every sign-in records what it did. In the Entra admin center, open a sign-in under Monitoring & health, then Sign-in logs, and look at the Conditional Access tab. It lists each policy that was evaluated and whether it was applied and met, applied and failed, not applied, or report-only. For a report-only policy it shows what the result would have been. This is how you find the administrator who would be blocked before the policy goes live, and it is also the first place to look when a user says they were blocked. The authentication details tab shows which method the user actually used, so you can tell whether a password plus authenticator code, or a security key, satisfied the sign-in.

### In practice

- After a near miss with a phishing site, Contoso creates a Conditional Access policy for the Global Administrator and other privileged roles. The grant control is **Require authentication strength: Phishing-resistant MFA**, set to **Report-only**.
- The sign-in log shows two administrators who would fail because they have only an authenticator app. Contoso gives them FIDO2 keys, confirms they have registered, then switches the policy to **On**.
- List the strengths in a tenant:

```powershell
Connect-MgGraph -Scopes "Policy.Read.All"
Get-MgPolicyAuthenticationStrengthPolicy | Select-Object DisplayName, PolicyType
```

`PolicyType` is `builtIn` for the three Microsoft strengths and `custom` for ones your team created.

- Before including a user in a strict policy, check their registered methods:

```powershell
Get-MgUserAuthenticationMethod -UserId ana.silva@contoso.com
```

### Common mistakes

- Treating all MFA as equal and leaving administrators on text message codes.
- Enforcing a strict strength before users have registered a method that meets it.
- Setting the policy to On with no report-only period.
- Forgetting a spare key, so a lost security key locks the user out.
- Excluding the emergency access accounts and then never testing them.

### Key ideas

- AiTM phishing relays a user's password and code to the real service in real time and steals the session.
- Phishing-resistant methods are bound to the real site's address, so a fake site gets nothing usable.
- An authentication strength is a named set of allowed methods, used in a grant control instead of plain MFA.
- The built-in strengths are Multifactor authentication, Passwordless MFA and Phishing-resistant MFA.
- Match the strength to the risk, check registration first and keep emergency accounts excluded.

### Key terms

- **Phishing-resistant MFA**: authentication that cannot be relayed through a fake site because it is bound to the real site's address.
- **Authentication strength**: a named set of allowed sign-in methods used in a Conditional Access grant control.
- **Adversary-in-the-middle (AiTM)**: an attack where a proxy relays a user's sign-in to the real service and captures the session.
- **Passkey**: a phishing-resistant sign-in credential, based on FIDO standards, stored on a device or security key.
- **Report-only mode**: a Conditional Access setting that logs what a policy would do without enforcing it.
