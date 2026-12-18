# Module 9: Social Engineering and Insider Threats

Many incidents do not start with a clever exploit. They start with a person being persuaded to do something: reset a password, open a file, hold a door or share a code. Others start from inside, with someone who already has legitimate access. This module explains why people are targeted, the common techniques (pretexting, vishing and smishing), the three kinds of insider threat, the verification procedures and least privilege that stop these attacks, and how to build a culture where staff report suspicious contact quickly. The goal is defence: you learn how these attacks work so that you can recognise and stop them.

## Lesson 1: Why people are the target

Attackers go where the effort is lowest. Breaking strong encryption is hard; asking a busy employee to help is often easier. Social engineering is manipulating people into giving up access, information or money.

### Key ideas
- **Social engineering** exploits human behaviour instead of a software flaw. It can be the whole attack or the first step of a larger one, such as getting a first set of credentials.
- Attackers lean on common pressures: **authority** ("I am the director"), **urgency** ("I need this in five minutes"), **helpfulness**, **fear** ("your account will be closed"), and **familiarity** or trust built through small talk or inside knowledge.
- Help desks, reception, finance and HR are favoured targets because their job is to help people and they can reset, release or pay.
- Attackers research first. Public sources such as company websites, social media profiles and job adverts give names, job titles, tools in use and the way staff write. This is called open-source intelligence (OSINT).
- In the MITRE ATT&CK framework, phishing and related contact fall under the Initial Access tactic, and social engineering also supports Credential Access and other tactics.
- Training alone does not fix this. Good defence combines **procedures** (what staff must do), **technology** (email filtering, multi-factor authentication) and **culture** (people feel safe to report).

### In practice
- When a request combines pressure, authority and a shortcut around the normal process, treat that combination as a warning sign in itself.
- Review what your organisation publishes. Does a staff directory, an org chart or a job advert reveal more than needed?
- A simple question to ask on any unusual request: "If this person is not who they say they are, what is the worst that happens?" The higher the damage, the stronger the verification.

### Common mistakes
- Treating social engineering as a problem for "gullible" people. Skilled, careful staff are caught too, usually when busy or stressed.
- Relying only on a yearly training video.
- Assuming that a caller who knows names and internal terms must be genuine. That knowledge can be gathered or stolen.

### Key terms
- **Social engineering**: manipulating people to gain access, information or action.
- **OSINT**: open-source intelligence, information gathered from public sources.
- **Initial Access**: the ATT&CK tactic for the techniques used to get a first foothold.

## Lesson 2: Common social engineering techniques: pretexting, vishing, smishing

Different channels suit different tricks. Knowing the names helps you describe an incident clearly in a ticket and spot patterns.

### Key ideas
- **Phishing** is a deceptive message, usually email, that tries to get a click, a login or a payment. **Spear phishing** targets a specific person or team with tailored detail.
- **Pretexting** is inventing a believable scenario, such as a new employee who cannot log in, a contractor, or an auditor, to get information or action. The made-up story is the pretext.
- **Vishing** (voice phishing) is the same idea by phone. Callers can spoof the caller ID, so a number that looks internal proves nothing. Voice cloning and AI-generated speech also exist, so a familiar voice is not proof of identity.
- **Smishing** is phishing by SMS or messaging apps, often with a short link and a delivery, bank or "security alert" story.
- **Business email compromise (BEC)** is a message, often impersonating an executive or supplier, that asks for a payment or a change to bank details.
- **Baiting** leaves something tempting, such as a USB drive labelled "Payroll". **Tailgating** follows an authorised person through a door (covered in Module 10).
- **MFA fatigue** (push bombing) sends repeated approval requests until a tired user taps "approve". The defence is number matching, fewer prompts and a clear rule: if you did not sign in, deny and report.
- Common warning signs: urgency, a request to skip the normal process, an unusual payment or reset, a link or attachment you did not expect, a sender address that is almost right, and a request for secrecy.

### In practice
- Look at where a link really goes before clicking. On a desktop, hover over it. On a phone, press and hold. Better still, go to the site yourself by typing its address.
- In a suspicious email, open the full headers and read the authentication results. A failed check does not prove an attack, and a pass does not prove safety, but it is useful evidence:

```text
Authentication-Results: mx.example.com;
  spf=fail smtp.mailfrom=billing@examp1e-pay.test;
  dkim=none;
  dmarc=fail header.from=example-pay.test
```

- Report a suspected phishing email so analysts can search for and remove copies from other mailboxes. In Exchange Online, administrators can trace a message with PowerShell:

```powershell
Get-MessageTrace -SenderAddress "billing@examp1e-pay.test" -StartDate (Get-Date).AddDays(-2) -EndDate (Get-Date)
```

### Common mistakes
- Trusting caller ID, display names or a familiar logo. All can be faked.
- Replying to a suspicious message to "ask if it is real". Use a separate, known channel.
- Not reporting because "nothing happened". An unreported attempt means no one checks the other mailboxes that got the same email.

### Key terms
- **Pretext**: an invented scenario used to gain trust.
- **Vishing / smishing**: phishing by voice call or by text message.
- **BEC**: business email compromise, impersonation aimed at payments or data.
- **MFA fatigue**: spamming approval prompts until the user accepts.

## Lesson 3: Insider threats: malicious, negligent and compromised

Not every threat comes from outside. Insiders already have accounts, knowledge and trust, so their actions can be harder to spot. Insiders include employees, contractors, interns and partners.

### Key ideas
- An **insider threat** is the risk that someone with authorised access harms the organisation, on purpose or not. There are three common types.
- **Malicious insider**: acts deliberately, for money, revenge, a new employer or another cause. Examples: copying customer lists before leaving, sabotaging systems, selling access.
- **Negligent insider**: no bad intent, but careless or poorly trained. Examples: emailing a spreadsheet to the wrong person, using a personal cloud drive for work files, ignoring a patch prompt.
- **Compromised insider**: a legitimate account or device that an outside attacker controls. The logins look normal because they use a real account. Stolen credentials and malware on an employee's laptop are typical causes.
- Negligence and compromise are usually more common than deliberate sabotage, so the basics (training, least privilege, MFA, patching) address most of the risk.
- Warning signs are about behaviour changes, not suspicion of people: large downloads, access to files unrelated to the job, activity at unusual hours or places, repeated failed access to restricted systems, use of unapproved tools to move data, and access to systems after a role change or resignation.
- Controls: **least privilege**, **separation of duties** (no single person can complete a sensitive action alone), logging and monitoring, **data loss prevention (DLP)** tools, regular access reviews, and a clean **offboarding** process.
- Treat monitoring fairly and legally. Tell staff what is monitored through policy, follow privacy law and involve HR and legal before investigating a person.

### In practice
- Find accounts that have not signed in for 90 days. They are candidates for review, since forgotten accounts are easy to misuse:

```powershell
Search-ADAccount -AccountInactive -UsersOnly -TimeSpan 90.00:00:00 |
  Select-Object Name, LastLogonDate, Enabled
```

- When someone leaves, disable the account, revoke tokens and sessions, collect devices and review shared access the same day:

```powershell
Disable-ADAccount -Identity "jsmith"
```

- A useful Windows Security log event when investigating account changes is **4724** (an attempt was made to reset an account's password). It records who attempted the reset and which account was targeted.

### Common mistakes
- Giving departing staff more time than needed with full access.
- Letting access build up as people change roles, so that long-serving employees can reach everything.
- Investigating a colleague informally. Follow the process, and involve HR and legal.

### Key terms
- **Insider threat**: risk from someone with authorised access.
- **Separation of duties**: splitting a sensitive task between people.
- **DLP**: data loss prevention, tools that detect or block sensitive data leaving.
- **Offboarding**: the process of removing access when someone leaves.

## Lesson 4: Defences: verification procedures and least privilege

A good procedure removes the need for a person to judge in the moment whether a caller is genuine. If the rule says "verify first", it is not rude to follow it, and the attacker's pressure no longer works.

{{visual:callback-verification}}

### Key ideas
- **Verification** means confirming identity through a channel and information the attacker does not control, before taking a sensitive action such as a password reset, MFA reset, payment or access grant.
- A strong help desk procedure for a reset request:
  1. Do not rely on caller ID or the voice.
  2. Hang up and **call back on the number held on record** (not one the caller gives), or contact the person through a verified channel such as the company chat.
  3. For high-risk accounts (executives, finance, administrators), also get **approval from the person's manager** or use an in-person or video check against a known photo.
  4. Do not use "knowledge" questions with answers found online, like date of birth or the name of a manager. Use information only the real user could provide, or better, use a self-service reset with MFA.
  5. Record the request, who verified it and how, in the ticket.
  6. Send a notification to the account owner's registered contact that a reset occurred.
- **Least privilege** limits the damage when verification fails. Give each person and account only the access the job needs, and review it on a schedule. Admin accounts should be separate from daily accounts.
- **Multi-factor authentication** raises the cost of a stolen password. Phishing-resistant methods such as FIDO2 security keys and passkeys resist fake login pages because they are tied to the real site.
- **Technical controls** support the procedures: email filtering with SPF, DKIM and DMARC, attachment sandboxing, link protection, blocking external lookalike domains, and banners that mark external email.
- **Payment procedures** such as a call-back and two approvers for any change of bank details defend against BEC.
- Procedures only work if they are the same for everyone. A rule with an exception for senior staff is the gap an attacker targets.

### In practice
- Write the reset procedure as a checklist and put it where the help desk works. A short ticket template can enforce it:

```text
Reset request checklist
[ ] Caller ID not used as proof
[ ] Called back on directory number
[ ] Manager approval (high-risk accounts)
[ ] MFA re-registration required
[ ] Account owner notified
[ ] Verifier name and time recorded
```

- Review who can reset passwords and reset MFA. Fewer people with this ability means fewer targets.

### Common mistakes
- Allowing a "quick" exception for an urgent request from someone senior.
- Verifying with a phone number from the same email or call that raised the doubt.
- Treating a successful reset as the end, without telling the real user.

### Key terms
- **Verification**: confirming identity through a trusted channel.
- **Call-back**: ending the contact and reaching the person through a number on record.
- **Phishing-resistant MFA**: methods such as FIDO2 keys and passkeys that cannot be replayed on a fake site.
- **SPF / DKIM / DMARC**: email authentication standards that help detect forged senders.

## Lesson 5: Building a reporting culture

Many attacks are stopped because one person said, "this looks odd." That only happens if reporting is easy, quick and safe.

### Key ideas
- A **reporting culture** is one where staff report suspicious messages, calls and mistakes quickly, without fear of blame.
- Make reporting **easy**: one button in the mail client, one phone number or chat channel, one short form. If people have to look up the process, many will not.
- Make it **safe**: thank people who report, including those who clicked or made a mistake. If someone is punished for admitting a click, the next person hides it, and the attacker gains time.
- Make it **useful**: tell reporters what happened. A short "thanks, that was phishing and we removed it from 40 mailboxes" shows the report mattered.
- Speed matters. A report in the first minutes lets the security team block the sender, reset a password and search for other victims before damage spreads.
- Run **phishing simulations** as training, not as a trap. Track the **report rate** (how many people reported) as well as the click rate, since a rising report rate shows a healthy culture.
- Report **near misses** and **policy gaps** too, such as a door that does not latch, or a procedure that people find hard to follow.
- Give staff clear wording for refusing: "I need to follow our verification process. I will call you back on your number on file."
- When an incident is real, the person who reports it becomes a key source of facts. Ask what they saw, did and clicked, and write it in the incident record.

### In practice
- A good report contains: who contacted you, how (email, phone, SMS), when, what they asked for, and what you did. Keep the original message. Forward it as an attachment so the headers stay intact.
- A model incident note for a suspected call:

```text
INC note
Reported by: Help desk agent
Contact: Phone, 10:42, caller ID shown as internal extension
Claimed identity: Director, Finance
Request: Urgent password reset, "locked out before a board meeting"
Action taken: Reset declined; call-back to directory number made
Outcome: Director confirmed they did not call
Follow-up: Block-list checked, staff alert sent, account monitored
```

### Common mistakes
- Making the reporting route different for each kind of problem, so people do not know where to go.
- Naming and shaming people who failed a simulation.
- Not following up, so staff stop reporting because nothing seems to happen.

### Key terms
- **Reporting culture**: staff report concerns quickly without fear of blame.
- **Near miss**: an event that could have caused harm but did not.
- **Report rate**: the share of simulated or real attempts that staff report.
- **Phishing simulation**: a safe, authorised test email used for training.
