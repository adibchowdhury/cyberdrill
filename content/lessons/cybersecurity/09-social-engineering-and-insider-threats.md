# Module 9: Social Engineering and Insider Threats

Many incidents do not start with a clever exploit. They start with a person being persuaded to do something: reset a password, open a file, hold a door or share a code. Others start from inside, with someone who already has legitimate access. This module explains why people are targeted, the common techniques (pretexting, vishing and smishing), the three kinds of insider threat, the verification procedures and least privilege that stop these attacks, and how to build a culture where staff report suspicious contact quickly. The goal is defence: you learn how these attacks work so that you can recognise and stop them.

## Lesson 1: Why people are the target

Imagine you want into the network of Brightwater Insurance. You could try to break its encryption, find an unpatched server or write malware that slips past its security tools, and each of those takes weeks of skilled work with no guarantee. Or you could phone the help desk at 8:55 on a Monday, say you are the finance director locked out before a board meeting, and ask for a password reset. The second route takes ten minutes and needs no technical skill at all. That difference in effort is why attackers so often go after people. In this lesson you will learn what social engineering is, which human pressures attackers use, who they target and how they prepare, and why the defence has to be built from procedures, technology and culture instead of from warnings alone. By the end you should be able to explain why a skilled, careful employee can still be fooled, and what makes an organisation harder to fool.

### What social engineering is

**Social engineering** is manipulating people into giving up access, information or money. It attacks human behaviour instead of a software flaw. Sometimes it is the whole attack: the finance clerk who is talked into paying a fake invoice has been robbed without any malware. More often it is the first step of a longer one. A password obtained over the phone is only the opening move. With it the attacker signs in, looks around and moves towards the data they really want, which is the attack lifecycle you studied in the second module.

The reason it works is that people are not designed to treat every request as hostile. Workplaces run on trust and cooperation. If every employee questioned every colleague, nothing would get done. Attackers take advantage of the sensible habits that make an office function.

### The pressures attackers use

Social engineers rely on a small set of pressures that push people to act before they think. **Authority** is the first. A request that appears to come from a director, the police or the IT department carries weight, and most people hesitate to question someone senior. **Urgency** is the second. "I need this in five minutes" leaves no time to check, and a person who feels rushed skips the steps they would normally follow.

**Helpfulness** is the third, and it makes help desks and receptions vulnerable, because helping is their job. **Fear** is the fourth: "your account will be closed today" or "the payment has failed" frightens people into clicking. **Familiarity** is the last. An attacker who knows the name of your manager, uses the right internal terms or chats about last week's event seems to belong, and the sense of belonging lowers the guard.

Notice that none of these tricks the person's intelligence. They go around it, by making the safe action feel rude, slow or risky. That is why careful, experienced staff are caught as well, usually when they are busy or tired, and why calling victims "gullible" misses the point.

### Who is targeted

Attackers choose roles that can do something useful on a single request. The **help desk** can reset passwords and MFA. **Finance** can release payments and change bank details. **Human resources** holds personal records and can add or remove staff. **Reception** can let a person into the building. **Executives and their assistants** have authority and access, and a message in their name moves quickly through the company.

The common thread is the power to reset, release, pay or admit. A good way to find your own organisation's exposure is to list every role that can do one of those things on someone else's say-so.

### How attackers prepare

A convincing request needs detail, and attackers collect it before they call. They use **open-source intelligence (OSINT)**, which is information from public sources. A company website lists departments and senior names. Professional networking pages show job titles, who reports to whom and which tools the company uses. Job adverts mention the exact software in use. Social media shows when a director is travelling, which is a perfect moment to claim an urgent request. Even the way staff sign off their emails can be copied.

This is why a caller who knows names and internal terms is not necessarily genuine. That knowledge can be gathered in an afternoon from public pages, or taken from a previous breach. Defenders cannot remove everything that is public, but they can review what the organisation publishes and ask whether a staff directory or an org chart tells strangers more than it needs to.

In the MITRE ATT&CK framework, which catalogues attacker behaviour, phishing and related contact belong to the Initial Access tactic, the techniques for getting a first foothold. Social engineering can also support later tactics, such as Credential Access when an attacker talks someone into revealing a password.

### Why training alone is not enough

Many organisations respond with a yearly training video. Training helps, but it cannot carry the whole load, because it asks every person to make perfect judgements under pressure, every time. A better design uses three layers together. **Procedures** say exactly what staff must do for risky requests, so the decision does not rest on gut feeling. **Technology** removes much of the risk before a person sees it: email filtering stops many malicious messages, and multi-factor authentication means a password given away is not enough on its own. **Culture** makes people willing to report suspicious contact and mistakes quickly. The rest of this module covers each layer.

### In practice

Start with a simple test for any unusual request: if this person is not who they say they are, what is the worst that happens? A request to confirm office opening hours has a small worst case. A request to reset an executive's MFA has a very large one. The bigger the damage, the stronger the verification should be, whoever is asking.

Treat a combination of pressure, authority and a shortcut around the normal process as a warning sign in its own right. "I am the director, it is urgent, and I cannot use the usual form" contains all three. Each might be innocent alone, but the combination is the pattern attackers use. Finally, review what Brightwater publishes about itself. Does the public staff directory list direct phone numbers and email addresses for the finance team? Does a job advert name the help desk software? Removing detail that has no business purpose makes the attacker's research harder.

### Common mistakes

- Treating social engineering as a problem for "gullible" people. Skilled, careful staff are caught too, usually when busy or stressed.
- Relying only on a yearly training video, with no procedures behind it.
- Assuming that a caller who knows names and internal terms must be genuine. That knowledge can be gathered or stolen.
- Giving the help desk the power to reset accounts, but no rules for checking who is asking.

### Key ideas

- Social engineering manipulates people, not software. It can be the whole attack or the first step of a longer one.
- Attackers use authority, urgency, helpfulness, fear and familiarity to make the safe action feel awkward.
- Roles that can reset, release, pay or admit, such as the help desk, finance, HR and reception, are favoured targets.
- Attackers research with OSINT first, so inside knowledge proves nothing.
- Defence combines procedures, technology and culture. Training alone is not enough.

### Key terms

- **Social engineering**: manipulating people to gain access, information or action.
- **OSINT**: open-source intelligence, information gathered from public sources.
- **Initial Access**: the ATT&CK tactic for the techniques used to get a first foothold.
- **Authority and urgency**: pressures an attacker uses to stop a person checking a request.

## Lesson 2: Common social engineering techniques: pretexting, vishing, smishing

On Tuesday three things happen at Brightwater Insurance. An email arrives for the accounts team, apparently from a supplier, asking them to use new bank details. A caller tells the help desk he is a new starter who cannot sign in. And a mobile phone buzzes with a text message about a missed parcel. They look unrelated, but they are the same attack in three channels: each invents a reason for the target to act quickly. Different channels suit different tricks, and knowing the names helps you describe an incident clearly in a ticket and notice patterns across incidents. In this lesson you will learn the main techniques, the warning signs they share, and how to examine a suspicious message. By the end you should be able to name each technique and say what to check before acting on it.

### Phishing and spear phishing

**Phishing** is a deceptive message that tries to get a click, a sign-in or a payment. It is usually email but can be any channel. The classic phishing message pretends to be a bank, a delivery company or an IT department, and carries a link to a fake sign-in page. The page looks right, but anything typed into it goes to the attacker.

**Spear phishing** is the targeted form. Instead of one message sent to thousands, it is written for a person or team, using details found through research: their manager's name, a project they are working on, a supplier they use. Because it reads as relevant, it is much harder to dismiss. The same idea scaled up to executives is sometimes called whaling.

### Pretexting

**Pretexting** is inventing a believable scenario, called the **pretext**, to get information or action. Examples are a new employee who cannot log in, a contractor who needs access to a server room, or an auditor who needs a list of staff. The story explains why the request is normal and why it needs to be done now. The attacker often plays the part with real confidence, uses the right vocabulary and may refer to real colleagues.

Pretexting is the foundation of the other techniques, which add a channel to the story. What makes it dangerous is that the request, taken alone, may be reasonable. Resetting a new starter's password is a daily task. The defence is not suspicion of the story but a procedure that checks identity whatever the story is.

### Vishing

**Vishing**, short for voice phishing, is pretexting by phone. The caller counts on a voice seeming more real than an email, and a live conversation puts the target under pressure to answer at once. Two facts make phone contact unreliable as proof. Callers can **spoof caller ID**, so a number that looks like an internal extension proves nothing. And voice cloning and AI-generated speech exist, so a familiar voice is also not proof of identity. For sensitive requests, nothing said or heard on an incoming call can be trusted. Only a channel you start yourself can.

### Smishing

**Smishing** is phishing by SMS or by messaging apps. The message is short and urgent, typically a delivery problem, a bank "security alert" or an unpaid toll, with a link in it. Small screens hide the web address and people read texts quickly, so these work well. They are also a route into the company: staff read work and personal messages on the same phone, and a link opened on a mobile device may sit outside the protections on the office network.

### Business email compromise

**Business email compromise (BEC)** is a message, usually impersonating an executive, a supplier or a lawyer, that asks for a payment or a change of bank details. It often has no link or attachment at all, only a plausible request in plain text, so email filters have little to catch. The attacker may have broken into a real mailbox and write from the genuine address, replying inside an existing conversation about a real invoice. The losses can be large because a single transfer is the entire prize.

### Baiting, tailgating and MFA fatigue

**Baiting** leaves something tempting for a person to pick up, such as a USB drive labelled "Payroll" in the car park. Plugging it in may run malware. **Tailgating**, covered with physical security in module 10, is following an authorised person through a door. **MFA fatigue**, also called push bombing, applies when an attacker already has a password and keeps sending approval prompts until a tired user taps Approve. Defences are number matching, fewer prompts, and a clear rule: if you did not sign in, deny the request and report it.

### Warning signs they share

Despite the different channels, the same signs keep appearing. There is urgency or a deadline. The request skips the normal process: "there is no time for the usual form." There is an unusual payment, reset or access grant. There is a link or attachment you did not expect. The sender's address is almost right, such as `billing@examp1e-pay.test` with a digit one in place of the letter L. And there is a request for secrecy, such as "do not tell anyone until it is done". Any one of these deserves a second look. Several together deserve a stop.

### Examining a suspicious email

Reading the message headers gives evidence that the visible text cannot. Three email authentication standards matter. **SPF** checks whether the server that sent the message is allowed to send for the domain. **DKIM** checks a cryptographic signature that proves the message was not altered and was signed by the domain. **DMARC** ties these to the visible From address and tells receivers what to do when checks fail. The result appears in a header called `Authentication-Results`:

```text
Authentication-Results: mx.example.com;
  spf=fail smtp.mailfrom=billing@examp1e-pay.test;
  dkim=none;
  dmarc=fail header.from=example-pay.test
```

Reading it: SPF failed, meaning the sending server is not authorised for that domain. There is no DKIM signature, and DMARC failed. A failed check does not prove an attack, because legitimate mail is sometimes misconfigured, and a pass does not prove safety, because attackers can set up valid records for their own look-alike domains. It is useful evidence, to be combined with the other signs.

### In practice

Before clicking a link, look at where it really goes. On a desktop, hover over it and read the address in the status bar. On a phone, press and hold. Better still, do not use the link: type the site's address yourself or use a bookmark. When a message demands action, contact the supposed sender on a number or channel you already hold, never on one in the message.

Report a suspected phishing email so analysts can find and remove other copies. In Exchange Online, an administrator can trace messages from a sender. The older `Get-MessageTrace` command is being replaced by `Get-MessageTraceV2`, so check which one your tenant offers:

```powershell
Get-MessageTraceV2 -SenderAddress "billing@examp1e-pay.test" -StartDate (Get-Date).AddDays(-2) -EndDate (Get-Date)
```

The command lists messages from that sender in the last two days, showing which mailboxes received them, so the team can remove the copies and warn the recipients. For the Brightwater call, a good ticket names each technique in plain words: pretext (new starter), vishing (phone), request skipped the process (urgency and authority).

### Common mistakes

- Trusting caller ID, display names or a familiar logo. All can be faked.
- Replying to a suspicious message to ask whether it is real. Use a separate, known channel.
- Not reporting because "nothing happened". An unreported attempt means nobody checks the other mailboxes that got the same email.
- Treating a passed SPF or DKIM check as proof that a message is safe.

### Key ideas

- Phishing is a deceptive message, and spear phishing is tailored to a person or team.
- Pretexting is the invented story. Vishing is that story by phone, and smishing is by text message.
- Business email compromise asks for a payment or a change of bank details, often with no link or attachment.
- Baiting, tailgating and MFA fatigue use curiosity, access and tiredness.
- Shared warning signs are urgency, skipping the process, an unusual request, an unexpected link, an almost-right address and secrecy.
- Email headers give evidence through SPF, DKIM and DMARC results, but neither a pass nor a fail is proof.

### Key terms

- **Phishing and spear phishing**: deceptive messages, the second one tailored to a target.
- **Pretext**: an invented scenario used to gain trust.
- **Vishing and smishing**: phishing by voice call or by text message.
- **BEC**: business email compromise, impersonation aimed at payments or data.
- **Baiting**: leaving something tempting to lure a victim.
- **MFA fatigue**: spamming approval prompts until the user accepts.
- **SPF, DKIM, DMARC**: email authentication standards that help detect forged senders.

## Lesson 3: Insider threats: malicious, negligent and compromised

At Brightwater Insurance, three different things go wrong in one month. A claims handler who has accepted a job at a rival copies the customer list to a personal drive on her last Friday. A colleague emails a spreadsheet of claimants to the wrong "Sam" because the address auto-completed. And a laptop belonging to an underwriter, infected weeks ago, is used by an outside attacker to read files late at night through the underwriter's normal account. All three are described as insider threats, because in each case the access came from inside the organisation's own trust. Yet the causes are completely different, and so is the right response. This lesson explains the three types, how to notice them without treating colleagues as suspects, and the controls that reduce all three. By the end you should be able to classify an incident as malicious, negligent or compromised and choose a sensible first response.

### What an insider is

An **insider threat** is the risk that someone with authorised access harms the organisation, on purpose or not. An insider is not only an employee. Contractors, interns, temporary staff and partners with accounts also count, because they hold the same kind of access. What makes insiders hard to defend against is that they already pass the checks. They have working accounts, they know where things are, and their activity looks normal because they are allowed to do it. The firewall and sign-in controls built to keep outsiders out do not apply.

### The three types

**A malicious insider** acts deliberately. The motive may be money, revenge after a dispute, a new employer who would value the customer list, or an outside party paying for access. Examples are copying records before leaving, sabotaging systems, or selling credentials. The Brightwater claims handler is in this group.

**A negligent insider** has no bad intent but is careless, rushed or poorly trained. Examples are emailing a file to the wrong person, storing work files on a personal cloud drive, plugging in an unknown USB stick, or ignoring a prompt to install a security update. The colleague with the auto-completed address is negligent. This group is usually the largest, because carelessness is far more common than malice.

**A compromised insider** is not really a person doing anything wrong. A real account or device has been taken over by an outside attacker. The sign-ins look genuine because they use the real username and sometimes the real laptop. Stolen credentials, phishing and malware on an employee's device are the usual causes. The underwriter's laptop is this case. From the security team's point of view, it looks like an insider, but the response is the one for an intrusion: lock the account, isolate the device and investigate.

Negligent and compromised insiders are more common than deliberate sabotage, so the ordinary basics address most of the risk: training, least privilege, multi-factor authentication and patching. Malicious insiders need extra controls, because they will deliberately look for gaps.

### Signs to watch for

Warning signs concern changes in behaviour, not suspicion of particular people. Examples are a large download or many files copied in a short time, access to data unrelated to the person's job, activity at unusual hours or from unusual places, repeated failed attempts to open restricted systems, use of unapproved tools to move data such as personal email or file-sharing sites, and access continuing after a change of role or a resignation. No one sign proves anything. Someone might download a lot because they are preparing a legitimate report. The signs are reasons to look, and the answer comes from checking.

Monitoring compares behaviour with what is normal for that person and role, and the same alert can mean very different things for the three types. A big download at midnight might be a malicious insider, a negligent one who is catching up on work, or an attacker using a compromised account. This is why a response begins with gathering facts, not with accusing anyone.

### Controls that reduce the risk

The central control is **least privilege**: if each person can reach only what their job needs, a malicious or compromised insider can only take that much. **Separation of duties** means no single person can complete a sensitive action alone, such as both adding a supplier and approving its payment, so abuse needs collusion. **Logging and monitoring** record who accessed what, so unusual behaviour can be detected and investigated afterwards. **Data loss prevention (DLP)** tools can detect or block sensitive data being emailed out or copied to removable media, and are useful against both careless and deliberate leaks.

Regular **access reviews** remove permissions that people no longer need, and a clean **offboarding** process matters most for leavers, who are the most likely to take data. The account should be disabled on the last day, sessions and tokens revoked, devices returned, and shared passwords and access changed. Some organisations also raise monitoring during a person's notice period.

### Fairness and legality

Monitoring staff is sensitive. Staff should know what is monitored, through a published policy, and the monitoring must follow privacy law. If a concern arises about a particular person, do not investigate informally or confront them. Involve HR and legal counsel early, follow a documented process, and protect the evidence. Informal investigations can damage a case, break the law and harm an innocent colleague, and for a compromised account, the person is a victim and should be treated as one.

### In practice

Forgotten accounts are easy to misuse. Find accounts in Active Directory that have not signed in for 90 days, and review them:

```powershell
Search-ADAccount -AccountInactive -UsersOnly -TimeSpan 90.00:00:00 |
  Select-Object Name, LastLogonDate, Enabled
```

Each result is a candidate for disabling, after you check with the account's owner or manager. When someone leaves, the account is disabled the same day:

```powershell
Disable-ADAccount -Identity "jsmith"
```

Then revoke their sessions in cloud services, collect devices, and review any shared access they held. When investigating account changes on a Windows system, event ID **4724** in the Security log records an attempt to reset an account's password. It shows which account made the attempt and which account was the target. A reset of an executive's password by a help desk account at 2 a.m. is exactly the kind of event worth following up. Together with the sign-in history, it helps tell the three types apart: a leaver's own account behaving oddly points to a malicious or negligent insider, and an account active from a new country points to compromise.

### Common mistakes

- Giving departing staff more time than needed with full access.
- Letting access build up as people change roles, so long-serving employees can reach everything.
- Investigating a colleague informally, rather than following the process with HR and legal.
- Assuming every insider incident is malicious, and missing that most are mistakes or stolen accounts.
- Watching only for outside attackers and having no view of what accounts do after sign-in.

### Key ideas

- An insider threat is the risk from someone with authorised access, whether employee, contractor or partner.
- There are three types: malicious (deliberate), negligent (careless) and compromised (an outsider using a real account).
- Negligence and compromise are more common than sabotage, so the basics address most of the risk.
- Warning signs are behaviour changes, such as unusual downloads, hours or access, and they call for checking, not accusing.
- Controls are least privilege, separation of duties, logging, DLP, access reviews and clean offboarding, applied fairly and legally.

### Key terms

- **Insider threat**: risk from someone with authorised access.
- **Malicious, negligent and compromised insider**: the three types, by intent and cause.
- **Separation of duties**: splitting a sensitive task between people.
- **DLP**: data loss prevention, tools that detect or block sensitive data leaving.
- **Offboarding**: the process of removing access when someone leaves.

## Lesson 4: Defences: verification procedures and least privilege

Back at Brightwater, the help desk analyst Sam takes the Monday morning call: a man says he is the finance director, locked out, with a board meeting in five minutes. Sam knows the director's name and the caller sounds confident. Sam also knows that if the caller is genuine, a delay is annoying, and if the caller is not, a reset gives an attacker the finance system. Without a rule, Sam has to decide this alone, under pressure, and any decision is a gamble. A good procedure removes the gamble. If the rule says "verify first, always", then following it is not rude and not a judgement about the caller. It is simply what everyone does, and the attacker's pressure has nothing to push against. This lesson teaches how to design that procedure, the layers that support it and how it fits with least privilege and multi-factor authentication. By the end you should be able to write the verification steps for a reset request.

### Verification: trusting a channel, not a person

**Verification** means confirming someone's identity through a channel and with information that the requester does not control, before a sensitive action such as a password reset, an MFA reset, a payment or an access grant. The key phrase is "does not control". The caller controls the voice, the caller ID and anything they say, so none of that can be the proof. Proof has to come from somewhere the real person controls and the attacker does not, such as the phone number on record in the company directory.

In the diagram, follow the request from the unknown caller, who claims to be the director and shows a spoofed caller ID. The help desk does not trust it. It looks up the number on record in the staff directory and calls the real employee on that number. The employee answers "I did not call", and the reset is declined. The account system is never touched. An impostor never receives that second call.

{{visual:callback-verification}}

### A strong reset procedure, step by step

Here is the sequence a help desk should follow for a request to reset a password or MFA.

1. Do not rely on caller ID or the sound of the voice. Neither is proof.
2. End the call and **call back on the number held on record**, found in the directory, not on one the caller gave. Alternatively, contact the person through a verified channel such as the company chat while they are signed in.
3. For high-risk accounts, such as executives, finance staff and administrators, also get **approval from the person's manager**, or use an in-person or video check against a known photo.
4. Do not use "knowledge" questions whose answers can be found online or in a leak, such as date of birth or the name of a manager. Use information only the real user could provide, or better, send them to a self-service reset protected by MFA.
5. Record the request, who verified it and how, in the ticket.
6. Notify the account owner at their registered contact that a reset took place, so a fraudulent one is noticed quickly.

The list is deliberately short enough to follow on a busy morning, and every line has a reason. A procedure with twenty steps gets skipped, and one that cannot be checked in the ticket afterwards gets forgotten. Each step answers a specific attack. The call-back defeats caller ID spoofing and cloned voices. The manager approval limits the damage if a help desk analyst is deceived. Recording the steps creates accountability, and the notification means a successful attack lasts minutes, not weeks.

### Why the procedure must apply to everyone

A procedure only works if it is the same for everyone. If the rule has an exception for senior staff, "just this once for the director", then the attacker will pretend to be the director. Exceptions are exactly where social engineers aim. A good procedure also protects the person following it. When Sam says "I have to call you back on your number on file", the caller cannot argue that Sam is being difficult, because the rule is the company's, not Sam's. Managers should say clearly that following verification is expected and that nobody will be criticised for delaying someone senior.

The same logic applies to money. **Payment procedures** such as a call-back to a known supplier contact and two approvers for any change of bank details defend directly against business email compromise, because a fake email alone cannot complete the change.

### Least privilege limits the damage when verification fails

Verification will sometimes fail, because people make mistakes and attackers improve. **Least privilege** is the second line of defence. Each person and account holds only the access the job needs, so a deceived help desk analyst cannot reset every account, and a compromised clerk cannot reach the payroll database. Review that access on a schedule, and keep administrator accounts separate from daily accounts so a phished everyday account does not carry administrator rights. Review who can reset passwords and MFA at all, since each person with that power is a possible target.

### Multi-factor authentication and technical controls

**Multi-factor authentication** raises the cost of a stolen or surrendered password, because the attacker also needs the second factor. Phishing-resistant methods such as FIDO2 security keys and passkeys go further: they are tied to the real website, so a fake sign-in page cannot use them.

Technical controls reduce how many attempts reach a person at all. Email filtering using SPF, DKIM and DMARC helps detect forged senders. Attachment sandboxing opens files in an isolated space to see what they do. Link protection checks addresses when clicked, and blocking or flagging look-alike external domains catches addresses like `brightwater-lns.test` pretending to be the company. A banner that marks email from outside the organisation reminds readers to take care with messages that claim to be from inside.

### In practice

A written checklist, placed where the help desk works, makes the procedure easy to follow under pressure. A short ticket template can enforce it, so a ticket cannot be closed without the boxes ticked:

```text
Reset request checklist
[ ] Caller ID not used as proof
[ ] Called back on directory number
[ ] Manager approval (high-risk accounts)
[ ] MFA re-registration required
[ ] Account owner notified
[ ] Verifier name and time recorded
```

Applying it to the Monday call: Sam does not reset anything. Sam says, "I need to call you back on your number on file," ends the call, and rings the director's directory number. If the director answers and confirms, the reset goes ahead with the manager approval box ticked and the notification sent. If the director says they never called, Sam has caught an attempt, and records the details for the report in the next lesson. Alongside the template, review who holds the power to reset passwords and MFA, and remove it from anyone who does not need it. Fewer people with this ability means fewer targets.

### Common mistakes

- Allowing a "quick" exception for an urgent request from someone senior.
- Verifying with a phone number taken from the same email or call that raised the doubt.
- Asking knowledge questions that an attacker can answer from public information.
- Treating a successful reset as the end, without telling the real user.
- Writing a procedure but never checking that the help desk follows it.

### Key ideas

- Verification confirms identity through a channel the requester does not control, such as a call-back to the number on record.
- A reset procedure combines a call-back, manager approval for high-risk accounts, no guessable knowledge questions, a record and a notification.
- The procedure must be the same for everyone, because exceptions are where attackers aim.
- Least privilege limits what a deceived person or a stolen account can do, and MFA raises the cost of a stolen password.
- Technical controls such as SPF, DKIM, DMARC, sandboxing and external-email banners reduce how many attempts reach a person.

### Key terms

- **Verification**: confirming identity through a trusted channel.
- **Call-back**: ending the contact and reaching the person through a number on record.
- **Phishing-resistant MFA**: methods such as FIDO2 keys and passkeys that cannot be replayed on a fake site.
- **Least privilege**: giving only the access needed.
- **SPF, DKIM, DMARC**: email authentication standards that help detect forged senders.

## Lesson 5: Building a reporting culture

Late on Monday afternoon, Sam at the Brightwater help desk is still thinking about the call. The caller had sounded genuine, and Sam was nearly pulled in before the call-back rule stopped it. Now Sam faces a choice that matters more than any technical control: say nothing, because nothing bad happened and it might look like fuss, or report it. If Sam reports, security can warn the other analysts, check whether the same caller tried the finance team, and block the number. If Sam stays quiet, the attacker simply tries the next person. Many attacks are stopped because one person said, "this looks odd". That only happens when reporting is easy, quick and safe. In this lesson you will learn what a reporting culture is, how to build one, how to measure it and how to write a report that security can act on. By the end you should be able to recommend how a company should handle reports of suspicious contact.

### What a reporting culture is

A **reporting culture** is one where staff tell security about suspicious messages, calls and their own mistakes quickly, without fear of blame. It is a property of the organisation, not a tool. A company can own an excellent email filter and still have a weak culture, if staff would rather hide a mistake than admit it. It matters because attackers rely on delay. Every hour between the first suspicious email and the first report is an hour in which more people may click, a stolen password may be used and data may leave.

### Why speed matters

Think about what a report in the first few minutes allows. The security team can block the sender and the web address, reset the password of anyone who entered it, and search every mailbox for other copies and delete them. A report a day later may arrive after the attacker has signed in, set up a mailbox rule to hide replies and started reading finance emails. The same report has much less value. Speed also explains why one person's report protects everyone else: it is a warning that only works if it is sent while it is still early.

### Making reporting easy, safe and useful

Three qualities make people report, and missing any one of them breaks the chain.

**Easy.** One button in the mail client, one phone number or chat channel, one short form. If people have to look up the process, most will not bother. Use the same route for every kind of problem, so nobody needs to decide first whether something counts as phishing, fraud or a physical problem.

**Safe.** Thank people who report, including those who clicked a link or made a mistake. This is the single most important rule. If someone is punished or shamed for admitting a click, the next person hides it, and the attacker gains time. The person who reports a click within five minutes has helped the company. The person who hides one for a week has not, and the culture decides which of the two people appears.

**Useful.** Tell reporters what happened. A short message such as "thanks, that was phishing and we removed it from 40 mailboxes" shows that the report mattered. Staff who never hear back conclude that reporting is pointless and stop.

### Phishing simulations and how to measure the culture

A **phishing simulation** is a safe, authorised test email sent to staff to practise recognising phishing. Done well, it is training: people who click are shown straight away what gave the message away, and the focus stays on learning. Done badly, it is a trap that names and shames, and it damages the trust that reporting depends on.

When you measure results, look beyond the **click rate**, the share who clicked. The **report rate**, the share who reported the message, is the better sign of a healthy culture, because it measures the behaviour you want. A falling click rate with a rising report rate is good news. A low click rate with a near-zero report rate may only mean people ignored the test, and would also ignore a real attack.

### What else to report

Staff should also report **near misses**, which are events that could have caused harm but did not, such as a call-back that exposed an impostor. Near misses show attackers' methods before they succeed. And staff should report **policy gaps**: a door that does not latch, a procedure that is too hard to follow, a tool that makes the safe action slow. If people work around a procedure, the procedure is the problem, and only reports tell you. A reception desk that lets visitors in without badges because the sign-in tablet is slow is a gap worth reporting, and it is better fixed by buying a faster tablet than by reminding staff of the rule. Collect these reports in one place and review them regularly, so the people who made them can see changes happen.

### Giving staff the words to refuse

People often follow a bad request only because they do not know how to refuse politely. Give them wording. "I need to follow our verification process, so I will call you back on your number on file" is polite, firm and completely normal. When refusing is expected and supported by managers, there is nothing personal in it, and the pressure attackers apply weakens. It also helps to practise. Role-play a pushy caller in team meetings, so the first time anyone says the sentence out loud is not during a real call with a senior-sounding voice demanding an answer. Having the words ready is what lets a junior employee say no to someone who outranks them.

### When the incident is real

When an incident is real, the person who reported it becomes a key source of facts. Ask what they saw, what they did and what they clicked, calmly and without blame, and write it into the incident record. The details such as the time of the call, the exact words and the number shown help the team find other victims and decide what to block. Keep the tone of the questions open: "what did you see next?" gets more than "why did you click?". If the person did click or enter a password, the first job is to contain the damage, by resetting the password, revoking sessions and checking the mailbox for new rules, and only afterwards to look at lessons. People who are treated well in this moment become the colleagues who report the next attempt within minutes.

### In practice

A good report answers who, how, when, what and what you did. Who contacted you, by which channel (email, phone, SMS), at what time, what they asked for, and what action you took. Keep the original message, and for email, forward it as an attachment or use your organisation's report button, so the headers stay intact; a normal forward can change or drop them. Here is a model incident note for the call Sam took:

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

The note is short and uses facts. It records the technique (a pretext by phone), the pressure (urgency and authority) and the result. The follow-up line is what turns one person's report into protection for everyone: an alert goes to the rest of the help desk and the finance team, and the director's account is watched for a few days. For the module project, the recommendation to the company reads the same way: a single reporting route, a thank-you for every report, feedback on what was done, and the report rate as the measure.

### Common mistakes

- Making the reporting route different for each kind of problem, so people do not know where to go.
- Naming and shaming people who failed a simulation, so nobody reports next time.
- Not following up, so staff conclude nothing happens and stop reporting.
- Measuring only click rate and never asking whether staff report.
- Forwarding a suspicious email normally instead of as an attachment or with the report button, which can lose the headers.

### Key ideas

- A reporting culture means staff report suspicious contact and mistakes quickly, without fear of blame.
- Speed matters: an early report lets security block the sender, reset passwords and remove other copies before damage spreads.
- Make reporting easy (one route), safe (thank people, never punish) and useful (tell them what happened).
- Treat phishing simulations as training, and track the report rate as well as the click rate.
- Report near misses and policy gaps, give staff polite wording to refuse, and record the facts of every real incident.

### Key terms

- **Reporting culture**: staff report concerns quickly without fear of blame.
- **Near miss**: an event that could have caused harm but did not.
- **Click rate and report rate**: the shares of staff who click a test message and who report it.
- **Phishing simulation**: a safe, authorised test email used for training.
