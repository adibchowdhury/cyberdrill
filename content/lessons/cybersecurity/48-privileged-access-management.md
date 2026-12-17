# Module 48: Privileged Access Management

A **privileged account** can change how systems work: create users, install software, read every file, turn off logging. **Privileged access management (PAM)** is the set of controls that limits who holds that power, when they hold it, how it is used and how it is watched. This module covers why these accounts are targeted, separating admin and everyday accounts, password vaults and just-in-time access, session recording, and break-glass accounts for emergencies. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only.

## Lesson 1: Why privileged accounts are targeted

Most attacks aim at one thing in the end: an account that can do whatever it likes.

### Key ideas
- **Privileged accounts** include domain and local administrators, `root` on Linux, cloud subscription owners, database administrators, network device admins and **service accounts** that run applications with high rights. A **standing privilege** is access that is always on, whether or not anyone needs it right now.
- Attackers usually start with an ordinary account (a phished user, a stolen password) and then try **privilege escalation**: moving up to an account with more rights. MITRE ATT&CK lists this as the Privilege Escalation tactic and lists Valid Accounts as a technique. A stolen admin credential needs no malware and looks like normal work.
- The impact grows with the rights. One compromised admin can disable security tools, delete backups, read all data and create new accounts to stay in (persistence). This is why ransomware crews aim for domain admin before they encrypt (module 47).
- **Least privilege** (module 6) means each account holds only the rights its task needs. PAM is how an organisation keeps to that for the most powerful rights, where mistakes cost most.
- Privileged access fails in predictable ways: too many admins, shared admin passwords that never change, admin rights used for email and browsing, service accounts with passwords nobody dares rotate, and no record of what admins did.
- Frameworks and audits ask about it directly. The CIS Critical Security Controls cover account management and access control management, and ISO/IEC 27001 and NIST SP 800-53 have matching controls (module 7).

### In practice
- Make a list: who holds administrator rights on which systems? Ask each owner to confirm who still needs it. The list is nearly always longer than expected.
- Include non-human accounts. Service accounts, scheduled-task accounts and API keys with admin rights belong on the same list.
- On Windows, review group membership with `Get-ADGroupMember -Identity "Domain Admins"` (the ActiveDirectory PowerShell module); on Linux, `getent group sudo` or the `wheel` group shows who can use `sudo`.

```powershell
# List members of a privileged group (needs the ActiveDirectory module)
Get-ADGroupMember -Identity "Domain Admins" | Select-Object Name, SamAccountName
```

### Common mistakes
- Counting only named people and forgetting service accounts, vendor accounts and old accounts of leavers.
- Granting administrator rights "just in case" and never reviewing them.
- Treating admin accounts as a technical detail when auditors and attackers both see them as the main target.

### Key terms
- **Privileged account**: an account with rights beyond an ordinary user's, such as administration.
- **Standing privilege**: access that stays on all the time.
- **Privilege escalation**: gaining higher rights than the account started with.
- **Least privilege**: giving only the access a task requires.
- **PAM**: privileged access management, the controls around powerful accounts.

## Lesson 2: Separating admin and everyday accounts

The account you read email with should never be the one that can change the domain.

### Key ideas
- Everyday work (email, web, documents, chat) is where phishing and malicious downloads arrive. If that same account is an administrator, one wrong click gives the attacker the keys.
- The fix is **separate accounts**: a normal account for daily work and a distinct **admin account** used only for administration. A common naming pattern is `jsmith` and `jsmith-adm`, so the two are easy to tell apart in logs and reviews.
- The admin account has no mailbox, is not used to browse the internet and signs in only on trusted administration machines. Microsoft's guidance calls such a hardened machine a **privileged access workstation (PAW)**.
- **Tiering** (module 47) goes further: separate admin accounts for different levels, so an account that manages workstations cannot sign in to domain controllers. A stolen credential then reaches only its own tier.
- Admin accounts need stronger sign-in: **multi-factor authentication (MFA)**, preferably phishing-resistant methods such as FIDO2 security keys, and longer passwords or passphrases (module 6).
- Rights should come through **groups and roles**, not direct grants, so a review can see who holds what. On Linux, `sudo` rules grant specific commands rather than a full root shell where possible, and logging records who ran what.
- Some tasks need no admin account at all. Where an everyday account only needs to do one privileged thing, give it that one thing, not the whole role.

### In practice
- Give each administrator a second account, with a different, strong credential, and remove admin rights from the everyday one.
- Limit where admin accounts can sign in. On Windows, use Group Policy "Deny log on" settings and authentication policies (module 47) so an admin account cannot sign in to ordinary workstations.
- On Linux, restrict who can use `sudo` and log it:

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

### Key terms
- **Separate admin account**: a distinct account used only for administrative work.
- **Privileged access workstation (PAW)**: a hardened computer used only for administration.
- **Tiering**: separating admin accounts by the level of system they may manage.
- **MFA**: requiring a second proof of identity in addition to a password.
- **sudo**: a Linux command that runs a task with higher rights, under rules and with logging.

## Lesson 3: Password vaults and just-in-time access

Passwords that nobody remembers and rights that nobody holds until needed are hard to steal.

### Key ideas
- A **privileged password vault** (or PAM vault) stores admin and service credentials in an encrypted store. People **check out** a credential after proving who they are, and every checkout is logged and can need approval.
- A good vault can **rotate** passwords automatically, for example after each use or on a schedule, so a stolen password stops working soon. This also solves shared accounts: nobody knows the password, and each use is tied to a person.
- A vault is not the same as an ordinary password manager. A PAM vault adds approval, rotation, session control and audit for shared and high-risk credentials. Its own protection matters most, because it holds the keys: strong MFA, a small set of administrators, backups and monitoring.
- **Just-in-time (JIT) access** removes standing privilege. A person requests a role for a task and a time, it is approved or checked, and the rights expire automatically (often after minutes or hours). Cloud and identity platforms offer this, for example Microsoft Entra Privileged Identity Management for roles and temporary Linux or database access through a PAM tool.
- **Just-enough access (JEA)** limits the scope: only the commands or resources the task needs. Windows has Just Enough Administration in PowerShell for this purpose.
- JIT works best with an **approval and reason**: a ticket number, a manager's approval, or an automatic rule for low-risk roles. The request log becomes evidence for audits (module 7).
- Service accounts are best replaced with **managed identities** or **group managed service accounts (gMSA)** where the platform supports them, so no human knows or types the password.

### In practice
- Start with the highest-risk credentials: domain admin, cloud owner, root and database administrator, and shared accounts for network equipment.
- Make the process fast enough that people use it. If checkout takes an hour, people will keep copies of passwords, which defeats the vault.
- Check the audit trail: who checked out what, when, and for which ticket.

```powershell
# Group managed service accounts need no stored password
Get-ADServiceAccount -Filter * | Select-Object Name, Enabled
```

### Common mistakes
- Buying a vault but leaving the old shared password in a spreadsheet.
- Setting JIT access to last days, which is just standing access with extra steps.
- Not protecting the vault itself, or having no way to open it if its own sign-in fails (see lesson 5).
- Rotating a service account password without checking what uses it, which breaks applications.

### Key terms
- **Vault**: an encrypted store for privileged credentials, with checkout and audit.
- **Credential rotation**: changing a password or key on a schedule or after use.
- **Just-in-time (JIT) access**: rights granted for a short period when needed.
- **Just-enough access**: limiting rights to what the task requires.
- **gMSA**: a Windows account type whose password is managed automatically by the domain.

## Lesson 4: Session recording and review

Controls limit access; recording shows what was done with it.

### Key ideas
- **Session recording** captures what happens during a privileged session: commands typed, screens shown or both. A **PAM proxy** or **jump host** (also called a bastion) is a controlled gateway that admins connect through, so sessions to servers, databases and network devices pass one point that can record them.
- Recordings serve three purposes: **deterrence** (people behave when they know they are watched), **investigation** (what exactly changed before the outage or breach) and **accountability** (an auditor can trace a change to a person and a ticket).
- Not everything needs video. For command-line sessions, logging commands is lighter and searchable. On Linux, `auditd` can record commands and `sudo` can log its I/O; on Windows, PowerShell script block logging (event 4104) and transcription record what was run (modules 18 and 29).
- **Live monitoring and alerts** matter as much as recordings. Examples worth alerting on: an admin account signing in outside its normal hours or from a new place, a new member added to a privileged group (event ID 4728 or 4732 on Windows), audit logs cleared (event 1102) and use of an admin account on an ordinary workstation. Feed these into the SIEM and the triage workflow (modules 31 and 35).
- Recordings need review. Unwatched recordings help only after something goes wrong. A common approach is to review a **sample** regularly, and every session for the most sensitive systems or for vendors.
- Recordings contain sensitive data, sometimes passwords typed on screen. Store them encrypted, restrict who can watch, and set a retention period that matches policy and law.
- Tell staff. A clear policy that privileged sessions are recorded, and why, supports trust and fits privacy law better than hidden monitoring. Legal and HR agree the wording.

### In practice
- Route administration of the most sensitive systems through a jump host so there is one place to log and record.
- Tie each privileged session to a ticket number where possible, so reviewers can compare "what was approved" with "what was done".
- In the SIEM, build a short list of alerts for privileged accounts and test that each one fires.
- Check log forwarding: logs kept only on the system an admin controls can be cleared by that admin.

```bash
# Example: see recent sudo use on a Debian or Ubuntu server
sudo journalctl _COMM=sudo --since "1 hour ago"
```

### Common mistakes
- Recording sessions and never reviewing any of them.
- Keeping logs only on the server being administered, where the admin can erase them.
- Recording without telling staff or without a policy on who can view and how long it is kept.
- Alerting on everything so that the real alert is lost among the noise.

### Key terms
- **Session recording**: capturing a privileged session so it can be reviewed later.
- **Jump host (bastion)**: a hardened gateway through which admin connections pass.
- **Accountability**: being able to link an action to a person and a reason.
- **auditd**: the Linux auditing system that records system calls and commands.
- **Retention**: how long records are kept before deletion.

## Lesson 5: Break-glass accounts and emergency access

Sometimes the normal way in is broken, and someone still has to get in.

### Key ideas
- A **break-glass account** (or emergency access account) is a highly privileged account kept for emergencies, named after the "break glass in case of emergency" fire alarm. It is for the day the identity provider is down, MFA fails, the vault will not open or every admin is locked out.
- Microsoft recommends having at least two emergency access accounts in Microsoft Entra ID, cloud-only (not tied to the on-premises directory), excluded from the normal conditional access policies that could lock them out, and protected by strong methods instead, such as a FIDO2 key. On other systems, the same idea applies: a local or out-of-band way in that does not depend on the failing system.
- The credentials are **long, random and stored offline**: sealed and kept in a safe, or split between two people who must both be present (**dual control**). Never keep them in the vault they are meant to rescue.
- Using one is an **event**, not a convenience. Every use must raise an alert to the security team and managers, need a reason, and be followed by a review and an immediate change of the credentials.
- The procedure is written down: who may authorise use, where the credentials are, how to confirm the emergency is real, how to use the account, how to log what was done and how to close it. Practise it, because an untried emergency process often fails when it is needed.
- Keep the number of break-glass accounts small and their use rare. They should have no daily use and should be tested on a schedule (for example sign-in tests that raise an expected alert), so you know they still work.
- Local administrator accounts on endpoints are a related case: use a tool such as Windows LAPS (Local Administrator Password Solution) so each computer has a different, rotated local admin password, retrievable only by authorised staff.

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

### Key terms
- **Break-glass account**: an emergency privileged account used only when normal access fails.
- **Dual control**: requiring two people together to perform a sensitive action.
- **Out-of-band**: reachable by a route that does not depend on the failing system.
- **LAPS**: Windows Local Administrator Password Solution, which gives each computer a unique, rotated local admin password.
- **Compensating control**: an alternative safeguard used where the usual control is not possible.
