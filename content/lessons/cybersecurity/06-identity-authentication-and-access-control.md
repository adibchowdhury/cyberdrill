# Module 6: Identity, Authentication and Access Control

Most breaches involve a valid account being used by the wrong person. Attackers steal, guess or buy credentials because logging in is easier than breaking in. This module covers how defenders prove who a user is, decide what they may do, and limit the damage when a credential is lost. It covers passwords and password managers, multi-factor authentication (MFA), access control models, least privilege and single sign-on. Use the commands only on systems you own or are authorised to administer. Example names use the reserved domain `example.com`.

## Lesson 1: Identity, authentication and authorisation

Dana Reyes starts work at Lakeside Logistics on Monday. By nine o'clock she needs to read email, open the finance share and approve supplier invoices. By Friday she has also been given access to a new reporting tool, and by next year she will move to another team and leave the company one day. Every one of those moments is a question the company's systems must answer: is this really Dana, what is she allowed to do, and what did she do? Most breaches start with a valid account in the wrong hands, so these three questions sit under almost every security control you will meet. In this lesson you will learn to keep them apart, to recognise the kinds of account an organisation has, and to follow an account through its life. By the end you should be able to take any login and say which part is identity, which is authentication and which is authorisation.

### Three questions behind every login

When Dana types `dreyes` into a sign-in box, she makes a claim. That claim is her **identity**: a username, an email address, an employee number or the name of a device. A claim proves nothing by itself, because anyone can type any name. If the system believed every claim, the sign-in box would be decoration.

So the system asks for proof. Checking the proof is **authentication**, often shortened to authn. Dana enters a password, and the system compares it with what it has stored. If they match, the system accepts that the person is the one who owns the identity `dreyes`.

Only then does the third question arise: what may this person do? Deciding that is **authorisation**, shortened to authz. Dana is allowed to open the finance share but not the human resources share. She may approve invoices up to an amount but cannot change a supplier's bank details. Authorisation always comes after authentication, because the system cannot decide what you may do until it knows who you are.

Keeping the two apart matters in practice. A user can be fully and correctly authenticated and still be refused: the sign-in worked, so the "access denied" message is an authorisation decision, and the fix is a permissions change, not a password reset. In an incident report, "the attacker bypassed authentication" and "the attacker was authorised to do more than they should" describe very different failures with different remedies.

### Proving it: the three kinds of factor

Proof comes in categories, called **authentication factors**. Something you **know** is a password, a PIN or the answer to a question. Something you **have** is a phone running an authenticator app, a hardware security key or a smart card. Something you **are** is a fingerprint, a face or another body feature, usually checked by the device in your hand.

The categories matter because each has a different weakness. What you know can be guessed, phished or leaked. What you have can be stolen or lost. What you are cannot be changed if it leaks. An attacker who has to defeat two different categories at once has a much harder job than one who needs only a password. A later lesson in this module builds on exactly that idea. For now, remember that "two passwords" is not two factors, since both are something you know.

### Accounting, and the idea of AAA

Once Dana is in and has been allowed to act, a well-run system writes down what she did: when she signed in, which files she opened, which settings she changed. This is **accounting**, also called auditing. Authentication, authorisation and accounting together are often called **AAA**. Accounting is what lets a security team answer "who did this?" after something goes wrong, and it only works when each action can be tied to one person.

That is why **shared accounts** are a problem. Suppose the finance team at Lakeside all use one account called `finance-shared` with one password. When a supplier's bank details are changed and money goes to the wrong place, the log says only that `finance-shared` did it. Nobody can be shown to be responsible, and nobody can be cleared. Shared accounts also make leaving awkward: when one person leaves, changing the password means telling everyone else. This is among the first things an audit flags.

### The kinds of accounts

Organisations have several kinds of account, and each calls for different care. **User accounts** belong to one person for everyday work. **Privileged accounts**, such as administrators, can change systems and other accounts, so a compromise of one is serious. **Service accounts** belong to programs, not people: a backup job or a web application needs an identity to read a database, and nobody types its password. They are easy to forget because no person notices when they are misused. **Shared** or **generic accounts** are used by several people, and as you have seen they break accountability.

Where do all these accounts live? In most organisations an **identity provider (IdP)** holds them and does the authenticating. In many companies this is Active Directory, Microsoft's directory service for Windows networks, or a cloud directory such as Microsoft Entra ID. Having one central place means an account can be created, changed and switched off once and take effect everywhere that trusts it.

### The life of an account: joiner, mover, leaver

Accounts are not static. The **identity lifecycle** has three stages, called joiner, mover and leaver. When someone joins, they get an account and only the access their role needs. When they move to a different job, their access should change: the new access is added and, importantly, the old access is removed. When they leave, the account is disabled on the day, not weeks later.

Each stage fails in a predictable way. Joiners are given a copy of a colleague's access "to save time", which means more than they need. Movers collect permissions and keep the old ones, which builds up over the years. Leavers' accounts stay enabled because nobody told IT, and attackers love them: an unmonitored account that nobody expects to use is a quiet way in. A good process has HR trigger the account changes, so IT does not rely on someone remembering.

### In practice

Reviewing the accounts on a machine begins with seeing what identity you are using. On Windows, `whoami /all` prints your user, your groups and your privileges. On Linux, `id` prints your user and group IDs, and `last` shows who signed in recently:

```bash
$ id
uid=1001(dreyes) gid=1001(dreyes) groups=1001(dreyes),1010(finance)
$ last -n 3
dreyes   pts/0   203.0.113.20   Mon Dec 21 09:02   still logged in
mpatel   pts/1   203.0.113.45   Fri Dec 18 16:40 - 17:12  (00:32)
reboot   system boot  6.8.0-45-generic Fri Dec 18 08:00   still running
```

Next, list local accounts on a Windows machine and see which are enabled and when they were last used:

```powershell
PS C:\> Get-LocalUser | Select-Object Name, Enabled, LastLogon

Name            Enabled LastLogon
----            ------- ---------
Administrator     False
dreyes             True 12/21/2026 9:02:11 AM
finance-shared     True 12/18/2026 4:41:50 PM
imagebuild         True
```

For each line ask three questions: whose account is this, is it still needed, and could we tell from the logs who used it? Here `finance-shared` fails the third question, and `imagebuild` is enabled but has never signed in, which suggests a leftover. Both go on the report.

### Common mistakes

- Using "authentication" and "authorisation" as if they mean the same thing. A user can be fully authenticated and still be correctly denied.
- Leaving accounts of former staff or contractors enabled because nobody told IT.
- Using one shared administrator account because it is convenient, then being unable to attribute any action.
- Forgetting service accounts, which nobody signs in with and nobody reviews.

### Key ideas

- Identity is a claim, authentication checks it with proof, and authorisation decides what the proven identity may do. Authorisation comes after authentication.
- Proof comes from something you know, have or are. Two things from the same category are still one factor.
- Accounting records what each identity did. It only works when accounts are not shared.
- Organisations have user, privileged, service and shared accounts, usually held in an identity provider such as Active Directory or Entra ID.
- Accounts have a life of joiner, mover and leaver, and each stage needs a process so access matches the person's current job.

### Key terms

- **Identity**: the claim of who someone is, such as a username.
- **Authentication**: proving an identity claim.
- **Authorisation**: deciding what an identity may do.
- **Authentication factor**: a category of proof: know, have or are.
- **AAA**: authentication, authorisation and accounting.
- **Service account**: a non-human account used by an application or scheduled task.
- **Identity provider (IdP)**: the service that holds identities and authenticates them.
- **Joiner, mover, leaver**: the stages of an account's lifecycle.

## Lesson 2: Passwords, password managers and credential risks

Lakeside Logistics has just had an audit, and the findings sound familiar: the finance team shares one account, several staff use the same password for work and for personal shopping sites, and nobody has ever checked whether any of those passwords have leaked. The auditor's question is simple: if one of these passwords were in an attacker's hands today, how would you know, and how much would it open? Passwords remain the most common credential, and the most abused. In this lesson you will learn how attackers actually get hold of passwords, what current guidance says a good password policy looks like, why a password manager is part of that answer, and how defenders spot an attack in the logs. By the end you should be able to rank password risks and recommend sensible fixes.

### How attackers get passwords

It is tempting to picture an attacker sitting at a sign-in page and guessing, but that is the least effective method, because systems slow down or lock out after a few failures. Real attacks go around that, and each one has a name worth knowing.

**Credential stuffing** takes lists of usernames and passwords leaked from other websites and tries them on your sign-in page. It works because many people reuse passwords. If Dana used the same password for a shopping site that was breached, an attacker holding that leaked pair can type it into Lakeside's email login and get in on the first try, without guessing anything.

**Password spraying** flips the approach. Instead of trying many passwords against one account, which triggers lockouts, the attacker tries a few very common passwords, such as `Welcome2026!`, against many accounts, one or two attempts each. No single account fails often enough to lock, but across hundreds of users a few will match.

**Phishing** tricks the user into typing the password into a fake page. **Infostealer malware** runs on a victim's computer and copies saved passwords and session cookies out of the browser. **Brute force against stolen hashes** is different again: if an attacker steals a database of password hashes, they can guess passwords offline as fast as their hardware allows, with nothing to slow them down. Against a fast hash such as NTLM, a format Windows has long used for password hashes, a modern graphics card can test guesses at enormous speed, because nothing slows the attacker down.

All of these point at the same two lessons. First, a password that is reused is only as safe as the weakest site that holds it. Second, whatever a defender stores must be built to survive theft.

### What a good password looks like now

For years the advice was to use a complex password and change it often. Evidence showed that this produced predictable results: users add a capital letter and an exclamation mark, then change `Summer2026!` to `Autumn2026!` when forced. Current guidance from NIST, in the digital identity guidelines SP 800-63B, reverses much of it.

Length matters more than complexity. The guidance sets a minimum of 15 characters when a password is the only factor, and 8 when it is one factor in multi-factor authentication. It says systems should accept long passphrases of at least 64 characters and any printable characters, including spaces. It says not to impose composition rules such as "one capital, one symbol" and not to force routine changes. It says to change a password only when there is evidence it has been compromised. And it says to check new passwords against lists of passwords that are known to be breached or very common, and refuse those.

A **passphrase** of several unrelated words, such as `lantern gravel oxide meadow`, is long, easy to remember and hard to guess, and far better than `P@ssw0rd!`, which satisfies most complexity rules and is among the first things an attacker tries. The key is that the words are chosen at random, not taken from a song or a saying.

### Password managers

Nobody can remember a unique 20-character random password for every account, so people reuse. A **password manager** solves that. It generates a long random password for each site, stores them in an encrypted vault and fills them in when needed. The user remembers one strong passphrase for the vault, and ideally protects it with a second factor too.

A manager also helps against phishing. It fills a password only on the exact web address it was saved for, so on a look-alike site it offers nothing, and the missing prompt becomes a warning sign. For a company, an approved manager gives somewhere safe to share a credential that really must be shared, instead of a chat message or a spreadsheet. It also lets users drop reuse, which removes the credential stuffing risk for those accounts.

### Passkeys

**Passkeys** go one step further and remove the password. They are built on FIDO2 and WebAuthn, standards for sign-in with public-key cryptography. When Dana registers, her device creates a key pair. The public key goes to the website, and the private key stays on her device, unlocked by her fingerprint, face or PIN. At sign-in, the site sends a challenge, the device signs it, and the site checks the signature with the public key. Nothing reusable crosses the network, so there is nothing to phish, stuff or steal from the site's database. The key is also tied to the site's real address, so a fake site gets nothing.

### How defenders protect and watch passwords

On the server side, passwords must never be stored as plain text. The standard is a slow, salted hash, as the cryptography module explained: a deliberately expensive algorithm such as bcrypt, scrypt or Argon2, with a unique random salt for each password so that identical passwords produce different hashes. This makes theft of the database much less useful.

Defenders also limit and watch failed sign-ins. A lockout after a number of failures stops guessing at one account, but be careful. If the lockout is strict and nobody is watching, an attacker can lock out real users on purpose by failing sign-ins as them, which turns a password attack into a denial of service. A softer approach slows down repeated failures, alerts when a pattern appears, and uses MFA. Also change default and hard-coded passwords on devices and applications when you install them. Default credentials on routers, cameras and web consoles are a classic way in.

### In practice

On a Windows machine, `net accounts` shows the local password and lockout policy (output trimmed here):

```cmd
C:\> net accounts
Minimum password length:                              8
Lockout threshold:                                    Never
Lockout duration (minutes):                           30
```

A threshold of `Never` means unlimited guesses, and a minimum length of 8 falls short of current guidance for single-factor passwords. Both belong in the audit report. Failed sign-ins are logged as event ID 4625 in the Windows Security log:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 20 |
  Select-Object TimeCreated, Message
```

Read the results for a pattern. Many failures against one account from one source suggests guessing. A few failures each against many different usernames from one source suggests spraying. A burst of failures followed by a success on the same account suggests the attacker got in, which makes it an incident. On a Linux system, review failed SSH sign-ins. On Ubuntu the service is `ssh`, and on Red Hat family systems it is `sshd`:

```bash
sudo journalctl -u ssh --since "1 hour ago" | grep "Failed password"
```

To check whether staff credentials have leaked, the Have I Been Pwned service tells you whether an email address appears in known breaches, and its Pwned Passwords feature lets a system check a password without revealing it, by sending only the first five characters of its hash. If an address appears, tell the user to change any reused password everywhere it was used.

### Common mistakes

- Forcing a password change every 30 or 90 days. Users respond with predictable patterns and the passwords get weaker.
- Requiring complexity but allowing short passwords. `P@ssw0rd!` meets most rules and is one of the first guesses.
- Writing passwords in a shared spreadsheet or chat channel instead of an approved password manager.
- Locking accounts after three failures without monitoring, so that a spraying attempt becomes an outage.
- Leaving default passwords on devices and applications.

### Key ideas

- Attackers mostly use stolen or reused passwords (stuffing and spraying), phishing, infostealers and offline guessing against stolen hashes.
- Because people reuse passwords, uniqueness matters as much as strength.
- Current NIST guidance favours length and screening against breached passwords, and advises against composition rules and routine changes.
- A password manager gives each account a unique random password, and passkeys replace the password with a key pair that cannot be phished.
- Defenders store slow salted hashes, watch failed sign-ins for patterns and avoid lockouts that attackers can abuse.

### Key terms

- **Credential stuffing**: trying leaked username and password pairs on other sites.
- **Password spraying**: trying a few common passwords against many accounts.
- **Passphrase**: a long password made of several random words.
- **Password manager**: a tool that creates, stores and fills in unique passwords.
- **Passkey**: a phishing-resistant credential based on public-key cryptography.
- **Salted hash**: a one-way scrambled form of a password, mixed with a random value.
- **Account lockout**: disabling an account after repeated failed sign-ins.

## Lesson 3: Multi-factor authentication and its weak points

After the audit, Lakeside Logistics decides that a better password is not enough. Even a long, unique password can be phished, and once an attacker has it, they simply sign in. The company's answer is multi-factor authentication (MFA): asking for a second, different kind of proof so that a stolen password alone gets the attacker nowhere. MFA blocks the large majority of credential attacks, but it is not one single thing. A text message code and a hardware security key are both called MFA, and they resist attacks very differently. This lesson explains how the common methods work, how attackers get around the weaker ones, and how to choose methods for different accounts. By the end you should be able to recommend an MFA method for a given user and explain what it does and does not stop.

### What MFA really requires

MFA means using two or more factors from different categories, as the first lesson in this module described: something you know, something you have and something you are. A password plus a code from the user's phone combines know and have, and an attacker who steals only the password fails. A password plus a security question is two things the user knows, so it is one factor type used twice and it adds little. A fingerprint on a laptop that also needs a PIN is two factors, although they are often checked together by the device.

The point is that each category fails in a different way, so an attacker must find two separate ways in. A fake web page can capture a password, but it cannot take the phone out of the user's pocket. That is why MFA is one of the most effective single controls you can add, and why audits ask for it, starting with email, remote access such as VPNs, cloud consoles and every administrator account. In the diagram, the second factor is checked after the password, and a stolen password alone is turned away.

{{visual:mfa-second-factor}}

### The common methods, from weaker to stronger

Methods are not equal, so it helps to rank them. At the weak end are **SMS and voice codes**. The code arrives as a text message, which can be intercepted or redirected. In a **SIM swap**, an attacker persuades a mobile provider to move the victim's phone number to a SIM card the attacker controls, and the codes then go to the attacker. Email codes are similar: they are only as safe as the mailbox.

Better are **one-time codes from an authenticator app**, called **TOTP**, for time-based one-time password. When you set up the app, the site and the app share a secret, usually by scanning a QR code. Afterwards both compute a short code from that secret and the current time, normally changing every 30 seconds. Nothing travels over the phone network, so there is nothing to intercept. This also explains a common support problem: if the phone's clock is wrong, its codes will not match the server's and will be rejected.

Next come **push notifications**, where the app asks "Is this you?" and the user taps Approve. They are easy to use, but weak against a trick described below, so well-run systems require **number matching**: the sign-in screen shows a number and the user must type it into the app, which proves they are looking at the real request. Strongest are **FIDO2 security keys and passkeys**. These use public-key cryptography, as the passkey explanation in the previous lesson described, and they are tied to the site's real address.

### Phishing-resistant MFA

Most MFA methods can be fooled by a good fake website, and this is the main weakness to understand. In a **real-time phishing proxy** attack, the attacker builds a look-alike of Lakeside's sign-in page that quietly passes everything to the real one. Dana types her password into the fake page, and the proxy forwards it. The real site asks for a code, so the fake page asks Dana for it, and she types it in. The proxy forwards the code in time, the real site accepts, and the proxy copies the **session cookie**, the small token that the site hands out to remember that you are signed in. The attacker now has a signed-in session, and Dana's MFA did its job on the real site and still lost.

**Phishing-resistant MFA**, meaning FIDO2/WebAuthn keys, passkeys and smart cards, stops this because the cryptographic answer is bound to the real website's address. The key signs a message that includes the address it was asked by. On the look-alike site the address is wrong, so the key refuses to answer or its answer is useless for the real site. In the diagram below, follow the look-alike proxy as it relays the password and the one-time code to the real site and copies the session cookie, then see the FIDO2 key refuse to answer because the address is wrong. CISA recommends phishing-resistant MFA for high-value accounts such as administrators.

{{visual:phishing-proxy-fido2}}

### Other ways attackers get around MFA

The proxy is not the only trick. **MFA fatigue**, also called push bombing, works against plain push notifications. The attacker already has the password, so they keep triggering sign-in attempts. Dana's phone buzzes again and again at night. Eventually she taps Approve to make it stop, or she assumes it is an IT glitch, and the attacker is in. Number matching and showing the requesting location make this much harder.

**Session token theft** skips the sign-in altogether. Malware on the user's computer copies the cookie issued after a successful login, and the attacker pastes it into their own browser. No password or code is needed, because the site believes the session is already approved. Short session lifetimes for sensitive applications and tying sessions to managed, healthy devices reduce the risk.

**Social engineering of the help desk** is a human route. The attacker phones support, pretends to be Dana with a lost phone, and asks for the MFA to be reset to a new device. If staff reset on the strength of a quick call, the strongest method in the world is bypassed. Resetting a factor must require proper identity verification, such as a manager's approval or a video check.

Finally, **legacy protocols** matter. Some older email protocols cannot ask for a second factor. If the system still accepts them, an attacker can authenticate with the password alone through that side door, whatever the main login requires. Turn them off.

### Putting MFA into practice

A sensible rollout starts with the accounts that matter most. Enable MFA for administrators and for remote access first, then everyone else. Choose the strongest method each group can use: FIDO2 keys for administrators, an authenticator app with number matching for most staff, and SMS only where nothing better is possible. Use **conditional access**, also called risk-based or adaptive authentication, to ask for more proof when something looks unusual, such as a sign-in from a new country or an unmanaged device.

Plan for failure too. Staff lose phones, so there must be a controlled recovery process, with backup codes stored safely. Weak recovery undoes strong MFA. And keep one or two **break-glass accounts**: emergency administrator accounts with long, offline-stored credentials, excluded from the policies that could lock everyone out if MFA or the identity provider fails. Because they bypass your normal controls, monitor them closely and alert on any use.

### In practice

You will not run many commands for MFA, but you will read logs and design policies. On a sign-in log, look for a burst of MFA denials or timeouts, followed by a success for the same user. That pattern is the signature of push fatigue, and it should be treated as a possible compromise: reset the password, revoke the session and contact the user. Likewise, an MFA registration for a new device right after an unusual sign-in suggests an attacker adding their own phone to keep access.

For Lakeside's audit finding "no MFA on remote access", the proposal reads: require MFA on the VPN and on email for all staff using an authenticator app with number matching, require FIDO2 keys for the three IT administrators, disable legacy mail protocols, and create two break-glass accounts with their credentials sealed in the safe. Each item answers a specific weak point from this lesson.

### Common mistakes

- Treating SMS as equal to a hardware key. Any MFA is better than none, but SMS is the weakest common option.
- Exempting executives or the service desk from MFA to avoid friction. Attackers target exactly those accounts.
- Enabling MFA on the main login but leaving legacy protocols open as a bypass.
- Resetting a user's MFA after a quick phone call without verifying who is asking.
- Having no break-glass accounts, or having them without monitoring.

### Key ideas

- MFA combines factors from different categories, so a stolen password alone is not enough.
- Methods range from SMS (weakest) through TOTP codes and push with number matching to FIDO2 keys and passkeys (strongest).
- Phishing-resistant MFA binds the sign-in to the real site address, so a look-alike proxy cannot use it.
- Attackers also use fatigue prompts, stolen session tokens, help-desk resets and legacy protocols.
- Roll out to administrators and remote access first, plan recovery, and keep monitored break-glass accounts.

### Key terms

- **MFA**: authentication using two or more different factor types.
- **TOTP**: a time-based one-time code from an authenticator app.
- **SIM swap**: moving a victim's phone number to an attacker's SIM to receive their codes.
- **Phishing-resistant MFA**: methods such as FIDO2 that cannot be relayed through a fake site.
- **MFA fatigue**: pestering a user with prompts until they approve one.
- **Session cookie**: the token a site issues after login to remember the session.
- **Conditional access**: asking for more proof when a sign-in looks unusual.
- **Break-glass account**: an emergency administrator account kept for when normal sign-in fails.

## Lesson 4: Access control models: RBAC, ABAC and least privilege

Once Lakeside Logistics knows that a person really is Dana, it still has to decide what Dana may touch. A company with 300 staff, 40 applications and thousands of folders cannot decide that one person at a time, and cannot leave it to chance either. If Dana's account is stolen, the attacker gets whatever Dana could reach, so every extra permission she holds is an extra risk. This lesson explains the main models organisations use to decide and manage access, from the simple rule at the centre of all of them, least privilege, to role-based and attribute-based designs and the controls around administrator accounts. By the end you should be able to design a small set of roles for a team, and explain how to stop access building up over time.

### Least privilege and its companions

**Least privilege** says that every user, program and service should hold only the permissions its task needs, and only for as long as it needs them. You met it in the operating system module, where it limited what a compromised account could do on one machine. Here it applies across the whole organisation. An accounts clerk does not need access to the source code repository, and a developer does not need to approve payments. When an attacker or a mistake reaches an account, least privilege limits the damage to that account's small area.

Two related ideas support it. **Need to know** limits access to information to the people who must have it to do their jobs, even when their role would otherwise allow it. **Separation of duties** splits a sensitive task between two people so that no one can complete it alone. At Lakeside, the person who adds a new supplier and bank details should not be the person who approves payments to it. Fraud now requires two people to collude, and an attacker needs to compromise two accounts.

### The main access control models

Access control models are different ways to decide who gets which permission. Each suits a different situation.

**Discretionary access control (DAC)** lets the owner of a resource decide who may use it. When Dana shares a folder and picks who can open it, that is DAC. File permissions on Windows and Linux work this way, as the operating system module showed. It is flexible, but it relies on every owner making good decisions.

**Mandatory access control (MAC)** takes the decision away from owners. The system attaches labels, such as classifications like Confidential, to data and to users, and enforces rules that users cannot override. SELinux on Linux is an example. MAC suits environments with strict classification, such as government and defence, and is rare in ordinary office file sharing.

**Role-based access control (RBAC)** is the model most businesses use. Permissions are attached to **roles**, such as Payroll Clerk or Help Desk, and people are given roles. When Dana joins as an accounts payable clerk, she is put in the `AP-Clerk` role and gets everything that role holds. When she moves, the role is swapped. Audits are simpler, because you can read what a role can do and who holds it. The main hazard is **role explosion**: if every small difference gets its own role, you end up with hundreds that nobody understands, and the model stops helping.

**Attribute-based access control (ABAC)** decides using attributes of the user, the resource and the situation. A rule might say that a user may open a finance report if their department is Finance, their device is compliant with company policy, and they are signing in from the corporate network or have completed MFA. ABAC is more flexible than roles, and can express rules that roles cannot, but it is harder to design and test, because a decision depends on many values. Many organisations use roles as the base and add attribute rules for the sensitive parts.

### Putting it together with groups

In practice, roles are usually built from **groups** in the directory. You create a group for each role, give the group the permissions on folders and applications, and place people in the group. Never give access to a named individual if a group can do it. When Dana leaves the team, taking her out of one group removes everything the group gave her. When an auditor asks who can open the finance share, you read one group's membership, not hundreds of separate entries.

To design roles for a team, follow a plain method. List the tasks each kind of worker does every day. For each task, find the smallest permission that allows it. Group tasks that always go together into a role. Write down who approves membership of each role. At Lakeside this might produce `AP-Clerk` (enter invoices), `AP-Approver` (approve invoices up to a limit) and `Finance-Reader` (read reports), with no one holding both `AP-Clerk` and `AP-Approver`, to keep separation of duties.

### Controlling privileged accounts

Administrator accounts are the most valuable, so they need extra controls, grouped under **privileged access management (PAM)**. The first is to separate accounts: an administrator uses an ordinary account for email and browsing and a different account for administration. The second is **just-in-time** elevation: instead of holding administrator rights all the time, the person asks for them for a defined task and a defined time, and the rights expire. The third is approval and recording: a second person or a ticket approves the request, and sensitive sessions are logged, or recorded on screen, so there is a trail. Together these shrink the time and the number of people an attacker could impersonate to gain full control.

### Stopping access from building up

The quiet failure in access control is **privilege creep**. People change roles and receive new access, but nobody removes the old. After a few years, someone who started in the mailroom can read payroll, and an attacker who takes over that account inherits all of it. The cure is regular **access reviews**, also called recertification. Every few months, the owner of each application or group is shown who has access and must confirm or remove each person. Reviews take effort, so concentrate them on privileged groups and the most sensitive data first, and tie them to the mover and leaver steps from the first lesson so that access is removed when the job changes.

### In practice

Start a review by listing who holds administrator rights, a list that should be short and expected. On Windows:

```powershell
PS C:\> Get-LocalGroupMember -Group "Administrators"

ObjectClass Name                      PrincipalSource
----------- ----                      ---------------
User        LAPTOP-021\Administrator  Local
Group       LAKESIDE\Domain Admins    ActiveDirectory
User        LAKESIDE\dreyes           ActiveDirectory
```

The last line is the finding: Dana, an accounts clerk, is a local administrator of her own laptop "so things just work". Replace that with a standard account and a controlled way to request elevation. On Ubuntu, see who is in the `sudo` group and what the current user may run with `sudo`:

```bash
$ getent group sudo
sudo:x:27:alee,mpatel
$ sudo -l
User alee may run the following commands on host app01:
    (ALL : ALL) ALL
```

`(ALL : ALL) ALL` means this user can run any command as any user, which is full administrator power. Ask whether that is justified or whether a narrower rule would do. To check who can reach a folder, use `ls -l /srv/finance` on Linux, or this on Windows:

```cmd
icacls D:\Finance
```

Look for entries naming individual people instead of groups, and for broad groups such as `Everyone` or `Authenticated Users`.

### Common mistakes

- Making people local administrators on their own laptops "so things just work".
- Giving a service account domain administrator rights because it was faster than finding the exact permission it needs.
- Granting access to a named person instead of a group, which leaves no trace when that person moves.
- Creating a new role for every small difference until nobody can explain them.
- Never reviewing access, so former project permissions stay for years.

### Key ideas

- Least privilege gives each user and program only the access its task needs. Need to know and separation of duties support it.
- DAC lets owners decide, MAC enforces labels the owner cannot change, RBAC attaches permissions to roles, and ABAC decides from attributes and context.
- Build roles from directory groups and grant access to groups, not to named individuals.
- Protect administrator accounts with separate accounts, just-in-time elevation, approval and recording.
- Regular access reviews remove the privilege creep that builds up as people change roles.

### Key terms

- **Least privilege**: the minimum access needed to do a job.
- **Need to know**: access limited to the information a person requires.
- **Separation of duties**: splitting a sensitive task between people.
- **RBAC**: permissions assigned through roles.
- **ABAC**: decisions based on attributes and context.
- **PAM**: controls and monitoring for privileged accounts.
- **Just-in-time access**: elevated rights granted for a limited time.
- **Privilege creep**: accumulated access a person no longer needs.
- **Access review**: a regular check that each person's access is still needed.

## Lesson 5: Single sign-on and federation basics

Lakeside Logistics now has MFA and roles, but Dana still signs in to email, the finance system, the timesheet tool, the reporting portal and the training site separately, each with its own password. That is five places to remember a password, five places to switch her off when she leaves and five sets of logs. Single sign-on (SSO) fixes this: Dana proves who she is once, and every connected application accepts that proof. Done well, SSO gives the organisation one place to enforce MFA and to cut off access. Done carelessly, it makes that one place the only target an attacker needs. In this lesson you will learn how SSO works step by step, the standards behind it, the difference between authentication and delegated authorisation, and the attacks and defences that matter. By the end you should be able to explain the benefits and risks of SSO to a manager.

### How single sign-on works

With SSO, one system takes on the job of authenticating people. This is the **identity provider (IdP)** from the first lesson, for example Microsoft Entra ID, Okta or Active Directory Federation Services. Each application stops keeping its own passwords and instead trusts the IdP's answer. The application is called a **service provider (SP)**, or a **relying party**, because it relies on the IdP.

Here is a typical sign-in to an application that uses SAML, one of the standards described below:

1. Dana opens the timesheet application in her browser.
2. The application sees that she is not signed in. It does not ask for a password, but redirects her browser to the IdP, along with a request saying which application is asking.
3. The IdP checks whether she already has a session. If not, it authenticates her, including the MFA step.
4. The IdP builds a signed message, called an **assertion**, stating who she is and some details about her, such as her email address and groups.
5. Her browser delivers the assertion to the application. The application checks the signature, using the IdP's public key which it was given when the two were connected, and if valid, signs her in.

When Dana opens the reporting portal later, she is sent to the IdP again, finds that her session is live and is passed straight back with a new assertion, with no prompt at all. That is the "single" in single sign-on.

### Federation: trust between organisations

**Federation** extends this trust beyond one company. Lakeside's partner, a customs broker, needs its staff to use a shipment-tracking portal that Lakeside runs. Creating and managing accounts for all of the partner's staff would be a burden and a risk, since Lakeside would never learn when one of them left the broker. In a federation, Lakeside's portal trusts the broker's IdP. The broker's staff sign in with their own employer's credentials, the broker's IdP vouches for them, and when someone leaves the broker, the broker's offboarding removes their access to Lakeside's portal at the same moment. Each organisation looks after its own people.

### The standards: SAML, OAuth 2.0 and OpenID Connect

Three standards are used to carry these messages, and the differences between them are a popular interview question.

**SAML 2.0** passes XML assertions, like the one in the steps above. It is widely used for enterprise web applications and for signing in to business software from a company directory.

**OAuth 2.0** is about something different: **delegated authorisation**. It lets one application act for you, with limited scope, without you giving it your password. When a calendar tool asks "allow this app to read your email?" and you click Allow, OAuth hands the app an **access token** that lets it read your email, and nothing else, until you revoke it. OAuth does not tell an application who you are. It is not an authentication protocol on its own, and describing it as one is a common error.

**OpenID Connect (OIDC)** adds the missing identity layer on top of OAuth 2.0. As well as an access token, the IdP returns an **ID token** that says who has signed in. OIDC is the usual choice for modern web and mobile applications, and the "Sign in with" buttons on many sites use it.

A short rule helps: SAML and OIDC answer "who is this?", and OAuth alone answers "what may this app do for them?".

### Kerberos inside a Windows network

Inside an Active Directory domain, SSO is usually provided by **Kerberos**. When Dana signs in to her laptop, a central service in the domain, called the key distribution centre and running on the domain controller, gives her a **ticket-granting ticket**. When she then opens a file share, her computer shows that ticket to the centre and receives a **service ticket** for that share, which the file server accepts without asking for her password. She typed her password once, at the start of the day, and every service in the domain uses tickets after that. The tickets expire after a limited time, 10 hours by default.

### Benefits and risks

The benefits are practical. Users keep fewer passwords, so there is less reuse. MFA and conditional access are enforced in one place and apply to every connected application. When someone leaves, disabling one account at the IdP cuts off every application at once. And there is one set of sign-in logs to watch, rather than 40.

The risk is the mirror image of the benefit. The IdP is now a **single point of failure**, because if it is down, nobody can sign in anywhere. It is also a high-value target, because compromising it, or compromising a user account with weak MFA, exposes every connected application. Specific attacks follow from this. Stolen session tokens, as the MFA lesson described, give access without a password. In a **forged SAML assertion** attack, an attacker who steals the IdP's signing key can create assertions for any user they like, and applications will accept them as genuine. In **OAuth consent phishing**, a user is tricked into clicking Allow for a malicious application, which then holds a valid token to their mailbox and files without ever learning their password or being stopped by MFA.

### Defending an SSO setup

The defences follow from those risks. Protect IdP administrator accounts with phishing-resistant MFA, because they control everything. Keep the IdP's signing keys protected and rotated. Monitor IdP logs for unusual sign-ins, new MFA registrations and new application grants. Restrict which applications users may consent to, so that unknown ones need administrator approval. Plan for outages with a tested fallback, such as the break-glass accounts from the MFA lesson. And take care of the side doors: if applications keep local passwords alongside SSO, an attacker can use them and skip the IdP's MFA entirely, so disable them wherever possible.

### In practice

When an account is compromised, the order of actions matters. Disabling the account at the IdP stops new sign-ins, but sessions and tokens already issued may stay valid for a while. The full response is to reset the password, revoke the user's active sessions and tokens so every connected application loses access, and review the account's recent activity. In Microsoft Entra ID this can be done in the admin centre, or with the Microsoft Graph PowerShell command `Revoke-MgUserSignInSession`. Disabling only the password is not enough while tokens are still valid.

Review the list of applications that users have granted access to in your IdP regularly. In Entra ID, look at the enterprise applications and their permissions and remove any that nobody recognises, especially those with broad rights such as reading all mail. Also review which applications are connected to the IdP at all, and look for ones still using their own local passwords.

For the Lakeside audit, the SSO answer to the task is two short lists. Benefits: one place for MFA, fast removal for leavers, fewer passwords to reuse and one log to watch. Risks: the IdP becomes a single point of failure and a high-value target, so it needs phishing-resistant MFA on its administrators, monitoring, restricted consent and a tested fallback.

### Common mistakes

- Leaving local application accounts enabled beside SSO, which gives attackers a side door that skips MFA.
- Weak MFA on the IdP because "it is just one login", when it is the login that unlocks everything.
- Confusing OAuth with authentication. OAuth grants an app limited access. It does not say who the user is.
- Forgetting to revoke sessions and tokens after a password reset, so the attacker stays signed in.
- Letting any user approve any application's request for access.

### Key ideas

- With SSO, users authenticate once at the identity provider and applications trust its signed answer instead of keeping their own passwords.
- Federation extends that trust between organisations, so each looks after its own people.
- SAML and OIDC carry identity, and OAuth 2.0 carries delegated permission. OAuth alone does not prove who someone is.
- Kerberos gives SSO inside a Windows domain through tickets.
- The IdP is both the biggest benefit and the biggest risk, so protect it with strong MFA, monitoring, restricted consent and a fallback, and revoke sessions as well as passwords when responding to a compromise.

### Key terms

- **SSO**: signing in once to reach many applications.
- **Identity provider (IdP)**: the service that authenticates users and vouches for them.
- **Service provider**: an application that trusts an IdP to authenticate users.
- **Federation**: trust between separate organisations' identity systems.
- **Assertion**: a signed statement from an IdP saying who a user is.
- **SAML, OIDC, OAuth 2.0**: standards for sharing authentication or delegated access.
- **Kerberos**: the ticket-based authentication system used in Active Directory.
- **Session token**: proof of a completed sign-in that an application accepts for a period.
- **OAuth consent phishing**: tricking a user into granting a malicious app access.
