# Module 57: Privileged Access Management

A **privileged account** can change how systems work: create users, install software, read every file, turn off logging. **Privileged access management (PAM)** is the set of controls that limits who holds that power, when they hold it, how it is used and how it is watched. This module covers why these accounts are targeted, separating admin and everyday accounts, password vaults and just-in-time access, session recording, and break-glass accounts for emergencies. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only.

## Lesson 1: Why privileged accounts are targeted

Think of a company's IT as a building with thousands of rooms. Most staff carry a pass that opens a few of them. A small number of people carry a master key that opens everything, switches off the cameras and can print more keys. Attackers know this, so they rarely stop at the first room they get into. They look for the master key. This lesson explains what a privileged account is, why it is the usual goal of an attack, and how to find out how many of them your organisation really has. We follow one invented company, Harbour Books, whose IT administrator Priya Nair keeps its systems running. By the end you should be able to name the kinds of privileged account, describe how an attacker reaches one, and carry out a first review.

### What makes an account privileged

A **privileged account** is one whose rights go beyond an ordinary user's: it can create and remove other accounts, install software, read every file, change security settings or turn off logging. The obvious examples are the domain administrator accounts in Windows, `root` on Linux, the owner of a cloud subscription, a database administrator and the administrator of a network device such as a firewall or switch. Less obvious but just as powerful are **service accounts**: accounts that a program, not a person, uses to sign in, such as the account that runs Harbour Books' backup software with the right to read every server. Nobody types its password, so nobody notices when it changes hands.

A privilege can also be **standing**, meaning it is always switched on whether or not anyone needs it at that moment. Priya's administrator account works at three in the morning and at three in the afternoon, whether she is fixing a server or on holiday. Standing privilege is convenient, and it is the main thing the rest of this module sets out to reduce.

### How an attacker reaches one

Attackers seldom begin with an administrator account. They begin with whatever they can get: a staff member who enters a password on a fake sign-in page, or a password reused from another site that was breached. That account can read one mailbox and a few shared folders, which is not enough. So the attacker tries **privilege escalation**, moving from an account with few rights to one with more. They look for an administrator who signed in to the same machine and left a credential behind, a service account with a weak password, or a file share holding a spreadsheet of admin passwords. MITRE ATT&CK, the public catalogue of attacker techniques that module 2 introduced, lists Privilege Escalation as one of its tactics and Valid Accounts as a technique, because using a real, stolen account is so common.

The reason is that a stolen administrator credential needs no malware. The attacker signs in with a real name and password, and everything they then do looks like ordinary administration. Security tools that look for odd programs have little to see.

### Why the impact is so large

The damage grows with the rights. One compromised administrator can turn off antivirus on every machine, delete the backups, read every customer record and create a new account that survives a password reset, which is **persistence**. This is why ransomware crews aim for domain administrator rights before they encrypt anything, as module 55 showed: with those rights, one command can reach every computer at once. Ask yourself what an attacker would need to wipe Harbour Books' backups and its servers on the same night: not skill with exploits, only one account that is allowed to do both.

### The principle, and how it fails

**Least privilege**, which module 6 introduced, means each account holds only the rights its task needs and for no longer than the task needs them. **Privileged access management (PAM)** is how an organisation keeps to that rule for the most powerful rights, where a mistake costs the most. The rest of this module covers its main tools.

First, learn how it usually fails. There are too many administrators, because rights were given "just in case" and never taken back. One shared administrator password is known to six people and has not changed in four years. Administrators read email and browse the web with the same account they use to manage servers. Service accounts hold passwords nobody dares change, in case something breaks. And nothing records what the administrators did.

Auditors and standards ask about all of this directly. The CIS Critical Security Controls include account management and access control management, and ISO/IEC 27001 and NIST SP 800-53 have matching controls, as module 7 described. So privileged access is the thing both attackers and inspectors look at first.

### Finding out what you have

You cannot manage what you have not counted. The first task is a list: who holds administrator rights on which systems, and for what reason? Ask the owner of each system to confirm each name. The list is nearly always longer than expected, because it includes accounts of people who have left, vendor accounts created for a project years ago, and the service accounts above. On Windows with Active Directory, the PowerShell command below lists the members of the Domain Admins group; it needs the ActiveDirectory module that comes with the Remote Server Administration Tools:

```powershell
# List members of a privileged group (needs the ActiveDirectory module)
Get-ADGroupMember -Identity "Domain Admins" | Select-Object Name, SamAccountName
```

The first part names the group and returns its members, and the second keeps only their display name and sign-in name so the list is readable. On Linux, `getent group sudo` (or `getent group wheel` on Red Hat family systems) shows who may use `sudo` to run commands as root.

### In practice

- Make the list and send it to each system owner to confirm. Remove anything nobody can justify.
- Include non-human accounts. Service accounts, scheduled-task accounts and API keys with admin rights belong on the same list.
- Repeat the review on a schedule, such as each quarter, because access creeps back as people change roles.

### Common mistakes

- Counting only named people and forgetting service accounts, vendor accounts and old accounts of leavers.
- Granting administrator rights "just in case" and never reviewing them.
- Treating admin accounts as a technical detail when auditors and attackers both see them as the main target.

### Key ideas

- A privileged account can change how systems work, and includes human administrators and service accounts.
- Attackers usually start with an ordinary account and escalate, and a stolen admin credential looks like normal work.
- The impact grows with the rights, which is why attackers aim for domain admin before ransomware.
- PAM keeps least privilege for the most powerful rights; common failures are too many admins, shared and unchanged passwords and no records.
- The first step is a complete list of who and what holds privilege.

### Key terms

- **Privileged account**: an account with rights beyond an ordinary user's, such as administration.
- **Standing privilege**: access that stays on all the time.
- **Privilege escalation**: gaining higher rights than the account started with.
- **Least privilege**: giving only the access a task requires.
- **PAM**: privileged access management, the controls around powerful accounts.

## Lesson 2: Separating admin and everyday accounts

When Priya Nair arrives at Harbour Books each morning, she opens her mail, reads a supplier's invoice attachment and browses a vendor's support site. Later she resets a server's settings. If one account does all of these, a single wrong click in the morning hands an attacker the rights she uses in the afternoon. This lesson shows the simplest and most effective way to prevent that: keep two accounts. By the end you should be able to explain why, set up the pattern and limit where the admin account can be used.

### Why everyday work is risky

Email, web browsing, documents and chat are where attacks arrive: a phishing message, a booby-trapped attachment, a download that is not what it claims to be. Module 18 covered how these work. Everything Priya opens in her morning is untrusted until proven otherwise, and any malicious program she starts runs with her account's rights. If that account is a domain administrator, the malicious program is one too. It does not matter how careful she is: even trained staff click on convincing messages sometimes, so the design must assume that one day the click will happen and make sure it lands on an account with nothing valuable in it.

### Two accounts for two jobs

The fix is **separate accounts**. Priya gets a normal account, `pnair`, for daily work, with no special rights. She also gets a distinct **admin account**, `pnair-adm`, which she uses only to administer systems. The naming pattern matters: it makes the two easy to tell apart in logs and in reviews. A reviewer who sees `pnair-adm` browsing a news site knows at once that something is wrong.

The admin account follows stricter rules. It has no mailbox, so a phishing message cannot reach it. It is never used to browse the internet. It signs in only on trusted machines used for administration. Microsoft calls a hardened computer kept for this purpose a **privileged access workstation (PAW)**: it runs only what administration needs, and does not open email or general web pages. The effect is that the account with the most power meets the least untrusted content.

### Tiering: separating by what the account may manage

The idea extends to **tiering**, which module 55 introduced for Active Directory. An organisation divides its systems into levels, with the domain controllers and identity systems at the top, servers in the middle and workstations at the bottom. It then gives separate admin accounts for each level and stops an account from a lower level signing in to a higher one, and the other way round. An attacker who steals the credential of someone who manages workstations then reaches only workstations, and cannot sign in to a domain controller with it. Each level is a wall that limits how far one stolen credential goes.

### Stronger sign-in for the admin account

An account that powerful deserves more than a password. Require **multi-factor authentication (MFA)**, which asks for a second proof of identity, and prefer the methods that cannot be tricked by a fake sign-in page, such as FIDO2 security keys, a small hardware device that checks the website's real address before it answers. Use long passwords or passphrases, and make them different from the everyday account's password. Module 6 covers why. The reason for the different password is simple: if the two accounts shared one, a breach of the everyday account, which is far more exposed, would hand over the admin account for free, and the whole point of the separation would be lost. For a quick check, Priya can ask whether an attacker who knows everything about `pnair` learns anything useful about `pnair-adm`. The answer should be no.

### Grant rights through groups and roles

Rights should come through **groups and roles** rather than direct grants to individuals. If a group named for the job holds the right, a reviewer can read the group's membership and see who has it, and removing someone from the group removes the right everywhere at once. If rights are scattered as individual grants, nobody can see the whole picture. On Linux, the equivalent is writing `sudo` rules that allow specific commands, rather than letting a person open a full `root` shell where possible, and letting the logs show who ran what. A rule such as allowing the web team to run only the command that restarts the web server is much safer than letting them open an unrestricted root shell, where every command they type is invisible to the rules.

Some tasks need no admin account at all. If an everyday account only needs to restart one service, give it that one right, not the whole administrator role.

### In practice

- Give each administrator a second account, with a different, strong credential, and remove admin rights from the everyday one.
- Limit where admin accounts can sign in. On Windows, use Group Policy "Deny log on" settings and authentication policies (module 55) so an admin account cannot sign in to ordinary workstations.
- On Linux, restrict who can use `sudo` and log it. `sudo -l` lists what the current user may run, and `visudo` edits the rules while checking the syntax before saving, so a typing error does not lock everyone out:

```bash
# Show what the current user may run with sudo
sudo -l

# Edit sudo rules safely; visudo checks syntax before saving
sudo visudo
```

- Review the admin group each quarter and remove accounts nobody can justify.

### Common mistakes

- Creating an admin account but still using it for email "just this once".
- Giving the admin account the same password as the everyday account.
- Letting admin accounts sign in anywhere, which defeats tiering.
- Making users local administrators on their own laptops for convenience.

### Key ideas

- Everyday work exposes an account to phishing and bad downloads, so it must not carry admin rights.
- Use two accounts: a normal one for daily work and a separately named admin account used only for administration.
- The admin account has no mailbox, no web browsing and signs in only on trusted machines such as a privileged access workstation.
- Tiering stops a credential for a lower level working on a higher one.
- Protect admin accounts with MFA, preferably phishing-resistant, and grant rights through groups and roles.

### Key terms

- **Separate admin account**: a distinct account used only for administrative work.
- **Privileged access workstation (PAW)**: a hardened computer used only for administration.
- **Tiering**: separating admin accounts by the level of system they may manage.
- **MFA**: requiring a second proof of identity in addition to a password.
- **sudo**: a Linux command that runs a task with higher rights, under rules and with logging.

## Lesson 3: Password vaults and just-in-time access

Two accounts reduce the exposure, but Priya's admin account still holds its rights around the clock, and Harbour Books still has shared passwords for the firewall and the backup system. This lesson introduces two controls that remove most of what is left: a vault that holds and rotates privileged passwords, and just-in-time access that gives rights only when needed. By the end you should be able to explain how each works, how they differ from a normal password manager and which accounts to start with.

### The problem with shared and long-lived passwords

Imagine the firewall's administrator password. Five people know it, it is written in a team document, and it has not changed since the person who set it up left two years ago. When something goes wrong, nobody can say who used it, and when someone leaves the team, nobody changes it, because that would mean telling the other four. And if one of the five is phished, the attacker has the password, and it will work until someone thinks to change it.

### Vaults

A **privileged password vault**, also called a PAM vault, stores admin and service credentials in an encrypted store. Nobody keeps the password. When Priya needs to sign in to the firewall, she signs in to the vault first, proving who she is with MFA, and **checks out** the credential. The checkout is recorded with her name, the time and the reason, and for sensitive systems it can wait for a manager's approval.

A good vault can **rotate** the password automatically, for example after each checkout or on a schedule. The password Priya uses at 10:00 no longer works at 10:30. That removes both problems at once: a stolen password goes stale quickly, and each use is tied to a named person even though the account is shared.

A vault is not the same as the password manager someone uses for their own accounts. A PAM vault adds approval, rotation, session control and an audit trail for shared and high-risk credentials. Because it holds every key, its own protection matters most: strong MFA, a very small group of administrators, tested backups and monitoring of everything done to it.

### Just-in-time access

A vault controls how a credential is used. **Just-in-time (JIT) access** goes further and removes the standing right altogether. The idea is the same as a hotel key card that opens your room only for the nights you booked. Priya's admin account has no administrator rights by default. When she needs them, she requests a role for a task and a length of time, perhaps "Server Administrator for two hours, ticket 4417". The request is approved by a person or a rule, the rights switch on, and they switch off automatically when the time ends. For the other 22 hours of the day, an attacker who steals the account finds an account with nothing in it.

Cloud and identity platforms offer this. Microsoft Entra Privileged Identity Management provides time-based and approval-based activation of roles, with options to require MFA and a written justification, and to notify others when a role is activated. Other tools provide temporary access to Linux servers and databases in a similar way.

**Just-enough access (JEA)** limits the scope instead of the time. Rather than "administrator", the person receives only the commands or resources the task needs. Just Enough Administration is a Windows PowerShell feature for this: a helpdesk worker can be allowed to restart one service, and nothing else, on a server, through a restricted PowerShell session. JIT and JEA work well together: the right amount of access, for the right time.

JIT works best with a reason attached: a ticket number, a manager's approval, or an automatic rule for low-risk roles. The log of requests becomes evidence for audits, as module 7 described.

### Service accounts

Service accounts are the hardest case, because no person is present to approve anything. The best fix is to remove the password. On Windows, **group managed service accounts (gMSA)** let the domain create and change the password automatically, and the servers that use the account retrieve it themselves, so no human ever knows or types it. In cloud platforms, a **managed identity** does the same job. Where these are available, use them in place of a service account with a stored password.

### In practice

- Start with the highest-risk credentials: domain admin, cloud owner, root and database administrator, and shared accounts for network equipment.
- Make the process fast enough that people use it. If checkout takes an hour, people will keep copies of passwords, which defeats the vault.
- Check the audit trail: who checked out what, when, and for which ticket.
- This command lists the service accounts in the domain that Active Directory manages automatically, and whether each is enabled:

```powershell
# Group managed service accounts need no stored password
Get-ADServiceAccount -Filter * | Select-Object Name, Enabled
```

### Common mistakes

- Buying a vault but leaving the old shared password in a spreadsheet.
- Setting JIT access to last days, which is just standing access with extra steps.
- Not protecting the vault itself, or having no way to open it if its own sign-in fails (see lesson 5).
- Rotating a service account password without checking what uses it, which breaks applications.

### Key ideas

- A PAM vault stores privileged credentials, releases them on checkout with approval and logging, and rotates them so stolen passwords expire.
- A vault differs from a personal password manager: it adds approval, rotation, session control and audit, and it must itself be tightly protected.
- JIT access removes standing privilege: rights are requested, approved and expire automatically.
- Just-enough access limits what can be done, and works with JIT.
- Replace service account passwords with gMSA or managed identities where possible.

### Key terms

- **Vault**: an encrypted store for privileged credentials, with checkout and audit.
- **Credential rotation**: changing a password or key on a schedule or after use.
- **Just-in-time (JIT) access**: rights granted for a short period when needed.
- **Just-enough access**: limiting rights to what the task requires.
- **gMSA**: a Windows account type whose password is managed automatically by the domain.

## Lesson 4: Session recording and review

Limiting access reduces the risk, but some administrators must still be allowed to change things, and when something goes wrong the first question is "what exactly happened?". This lesson covers how to record and watch privileged activity. By the end you should be able to explain the three purposes of recording, choose between recording screens and logging commands, name alerts worth setting and describe how to handle the privacy side.

### Why record at all

Picture Harbour Books' order database failing on a Friday evening, with a table missing. Four people have administrator access, and each says they did not touch it. Without a record, the company can only guess. With one, it can see that at 17:42 a session opened by `pnair-adm` ran a command that dropped the table, from ticket 4452, and that it was a slip while cleaning up test data. The record turns an argument into an answer. Just as useful, it can show that nothing improper happened, which protects an honest administrator from being blamed for something they did not do. Records work both ways, and people who understand that tend to welcome them.

Recording serves three purposes. **Deterrence**: people behave carefully when they know their actions are recorded. **Investigation**: after an outage or a breach, you can see exactly what changed and when. **Accountability**: an auditor can trace a change to a person and a ticket, with nothing taken on trust.

### Where to put the recorder

If administrators connect directly from their own computers to dozens of servers, there is no single place to record. A **jump host**, also called a **bastion** or a **PAM proxy**, solves that: it is a hardened gateway through which admin connections to servers, databases and network devices must pass. The sessions are made through it, so it can log or record all of them, and the target systems accept administration only from it.

Recording has a cost in storage and in the time to review, so match the method to the risk. Not everything needs video. A full screen recording suits graphical sessions, such as a remote desktop on a server, where what matters is what the administrator clicked and saw. For command-line sessions, logging the commands is lighter and can be searched, which a video cannot. On Linux, the `auditd` service can record commands and the `sudo` tool can log what it runs. On Windows, PowerShell script block logging, which writes event 4104, and transcription record what was run, as modules 19 and 31 explained.

### Watching live: alerts

Recordings answer questions afterwards, and a breach found weeks late has already done its harm. **Alerts** give a warning while it matters. For privileged accounts, a short list of events is worth an alert. Each of these is rare in a well-run network, so when one happens it deserves a person's attention, and none of them requires the alert system to understand anything complicated:

| Event | Why it matters |
| --- | --- |
| An admin account signs in at an unusual hour or from a new place | A stolen credential used by someone else |
| A new member is added to a privileged group (Windows events 4728 for a global group and 4732 for a local group) | An attacker creating persistence |
| The audit log is cleared (event 1102) | Someone hiding what they did |
| An admin account signs in to an ordinary workstation | Tiering has been broken, or the account is stolen |

These feed the SIEM, the central system that collects logs, and the triage process from modules 34 and 42. Keep the list short enough that each alert gets looked at, and test that each actually fires. A rule that has never been tested may be silently broken, and a broken alert is worse than none because it gives false comfort. A simple test is to perform the event in a safe test group or lab, such as adding a harmless test account to a test privileged group, and confirm that the alert reaches the right inbox.

### Review, retention and privacy

Recordings nobody looks at help only after something has gone wrong. A common compromise is to review a **sample** regularly, and every session for the most sensitive systems and for outside vendors, who are not covered by the company's normal supervision.

Recordings themselves contain sensitive data, sometimes passwords typed on screen. Store them encrypted, restrict who can view them and set a retention period that fits policy and law, so they are deleted when they are no longer needed. Tell staff that privileged sessions are recorded and why, and who may view the recordings and under what conditions. A clear, published policy supports trust and fits privacy law far better than hidden monitoring does. Legal and HR agree the wording.

One more point: records on the machine the administrator controls can be erased by that administrator, which is why audit logs must be sent to a separate system as they are written.

### In practice

- Route administration of the most sensitive systems through a jump host so there is one place to log and record.
- Tie each privileged session to a ticket number where possible, so reviewers can compare "what was approved" with "what was done".
- In the SIEM, build a short list of alerts for privileged accounts and test that each one fires.
- This command shows recent `sudo` use on a Debian or Ubuntu server by reading the system journal, filtered to the `sudo` program, for the last hour:

```bash
# Example: see recent sudo use on a Debian or Ubuntu server
sudo journalctl _COMM=sudo --since "1 hour ago"
```

### Common mistakes

- Recording sessions and never reviewing any of them.
- Keeping logs only on the server being administered, where the admin can erase them.
- Recording without telling staff or without a policy on who can view and how long it is kept.
- Alerting on everything so that the real alert is lost among the noise.

### Key ideas

- Session recording supports deterrence, investigation and accountability.
- A jump host gives one controlled place through which admin sessions pass and can be recorded.
- Command logging is lighter and more searchable than video for command-line work.
- A short list of tested alerts on privileged activity gives warning in time; send logs off the administered system.
- Review samples, protect and expire recordings, and tell staff under a clear policy.

### Key terms

- **Session recording**: capturing a privileged session so it can be reviewed later.
- **Jump host (bastion)**: a hardened gateway through which admin connections pass.
- **Accountability**: being able to link an action to a person and a reason.
- **auditd**: the Linux auditing system that records system calls and commands.
- **Retention**: how long records are kept before deletion.

## Lesson 5: Break-glass accounts and emergency access

Everything so far makes access harder: MFA, vaults, approvals, time limits. What happens when those controls themselves fail? Suppose Harbour Books' identity provider has an outage on a Monday morning, and every administrator is locked out of the system that is meant to fix it. Someone must still be able to get in. This lesson covers the planned, tightly guarded answer. By the end you should be able to explain what a break-glass account is, how to protect it, what to do when it is used and why to test it.

### What a break-glass account is

A **break-glass account**, also called an emergency access account, is a highly privileged account kept for emergencies only. The name comes from the fire alarm behind a pane of glass: you break it only when there is a real emergency, and breaking it is noticed. The account exists for the day the identity provider is down, multi-factor authentication stops working, the vault will not open or every administrator is locked out by a mistake in a security policy.

The design has to survive the failure of the very things the other accounts depend on. Microsoft's guidance for Microsoft Entra ID, for example, is to keep at least two emergency access accounts for redundancy. They are cloud-only, using the organisation's own `.onmicrosoft.com` domain with no dependency on a federated sign-in from the on-premises directory. They are excluded from the Conditional Access policies that might otherwise block them, since a policy requiring a compliant device could make the account unusable in precisely the emergency it was made for. Instead they are protected by a strong, phishing-resistant method such as a FIDO2 security key. The same idea applies to other systems: a local or out-of-band way in, meaning a route that does not depend on the failing system.

### Protecting the credentials

The credentials are long and random and **stored offline**: printed and sealed in a safe, or split into two parts held by two people who must both be present, a practice called **dual control**. They must never be stored in the vault or directory they are there to rescue, because that is exactly what may be unavailable. And because the account is excluded from some normal protections, it needs others in their place, called **compensating controls**: strong credentials, tight alerts and a firm rule about when it may be used.

### Using it is an event

Using a break-glass account is an incident to record, not a convenience. Every use should raise an alert to the security team and to managers, require a stated reason, be followed by a review and be followed at once by changing the credentials, since someone has now seen them. The use should be short and limited to fixing the problem.

The procedure should be written down before it is needed: who may authorise use, where the credentials are, how to confirm the emergency is real, how to use the account, how to log what was done and how to close it. Untried emergency plans often fail on the day. The sealed envelope has gone missing, the safe's combination is held by someone on leave, or the password expired a year ago.

### Keeping it rare and tested

Keep the number of break-glass accounts small and their use rare. They should have no daily purpose, and nobody should be tempted to sign in with them "to check" outside a planned test. A rarely used account is also easy to forget, so assign a named owner who is responsible for it, and review who that owner is when people change jobs. Test them on a schedule, such as every few months, with a planned sign-in that raises the expected alert, so you know both that the account works and that the alert does. After a test, rotate the credentials and record the test.

### A related case: local administrator accounts

Every Windows computer has a local administrator account, and if all the machines share the same password, one stolen password opens every one of them. **Windows LAPS**, the Local Administrator Password Solution, gives each computer a different local administrator password, changes it regularly and stores it in the directory where only authorised staff can read it. Windows LAPS backs up the password of a local administrator account for devices joined to Active Directory or Microsoft Entra, and is built into current Windows versions. It acts as a small break-glass arrangement for each machine.

### In practice

- Write the procedure on one page: trigger, approvers, retrieval, use, logging, rotation afterwards.
- Set an alert on every sign-in by a break-glass account, sent to more than one person.
- Test every few months, then rotate the credentials and record the test.
- Review the procedure after every real use and fix what was awkward.

### Common mistakes

- Using the break-glass account for routine work because it "just works".
- Putting its password in the same vault or directory that might be down.
- Having no alert when it is used, so misuse goes unnoticed.
- Never testing the process, then finding the sealed envelope is missing or the password has expired.
- Excluding the account from every protection without replacing them with strong compensating controls.

### Key ideas

- A break-glass account is a privileged account for emergencies when normal access fails, designed not to depend on what may be down.
- Keep at least two, cloud-only where relevant, protected by strong methods such as FIDO2 keys.
- Store credentials offline under dual control, never in the system they rescue.
- Every use raises an alert, needs a reason, is reviewed and is followed by changing the credentials.
- Write, practise and test the procedure; use Windows LAPS for local admin passwords on endpoints.

### Key terms

- **Break-glass account**: an emergency privileged account used only when normal access fails.
- **Dual control**: requiring two people together to perform a sensitive action.
- **Out-of-band**: reachable by a route that does not depend on the failing system.
- **LAPS**: Windows Local Administrator Password Solution, which gives each computer a unique, rotated local admin password.
- **Compensating control**: an alternative safeguard used where the usual control is not possible.
