# Module 18: Email and Phishing Defence

Email is still the most common way into an organisation. One convincing message can steal a password, install malware or trick finance into paying a fake invoice. This module teaches how phishing works and why it succeeds, how to read an email header, how SPF, DKIM and DMARC prove who sent a message, how email gateways filter links and attachments, and how to handle and report a suspicious email. It focuses on defence: spotting, analysing and stopping phishing in your own organisation.

## Lesson 1: How phishing works and why it succeeds

Every organisation has an email address that anyone in the world can write to, and every employee has a mailbox that will show them what arrives. That is exactly what makes email the favourite starting point for attackers. They do not need to find a flaw in your firewall if they can persuade one person to type a password into the wrong page. In this lesson you will learn what phishing is, the forms it takes, why it works even on careful people, and what to check before you trust a message. We follow one example: an employee called Dana at an example company, Northwind Traders, who receives a message that appears to come from payroll.

### What phishing is and the forms it takes

**Phishing** is a message that pretends to come from someone the reader trusts, in order to make them click, open, reply or pay. The word is a play on "fishing": the attacker throws out bait and waits to see who bites. The first versions were mass emails sent to millions of people, where a tiny percentage responding was enough to profit.

Over time attackers became more selective, and different names mark how targeted a message is. **Spear phishing** is aimed at one person or team and uses real details about them, such as their job title, their manager's name or a project they are working on. **Whaling** is spear phishing aimed at senior executives, whose accounts and approvals are worth the most. The same trick works outside email: **smishing** uses text messages and **vishing** uses phone calls.

The most expensive form often contains no link or attachment at all. **Business email compromise (BEC)** is fraud by email: a message that appears to be from a boss or supplier asks for an urgent payment, a change of bank details or a batch of gift cards. Because there is no malware to detect, technical filters have little to catch, and lesson 6 deals with it in detail.

### What attackers want

A phishing message aims at one of three results. The first is **credentials**: the link leads to a fake sign-in page that looks like the real one, and when the victim types their username and password the attacker collects them. This is called **credential harvesting**. The second is **malware**: an attachment or a link delivers software that gives the attacker a foothold on the computer. The third is **money or data**: the victim is persuaded to make a payment or send information that the attacker could not otherwise reach. Which one the attacker chooses depends on what is easiest in your organisation.

### Why it works: pressure on people

Phishing works because it targets how people decide, not how software works. A well-built message puts pressure on the reader. **Urgency** ("your account will be closed today") leaves no time to think. **Authority** ("a request from the CEO") makes people reluctant to question it. **Fear** ("unusual activity on your account") and **reward** ("you have a refund waiting") both push the reader to act first and check later. These are the same tactics described in the social engineering module, applied through a mailbox.

Busy people are also in the habit of clearing messages quickly. Dana receives a hundred emails a day, and the one that says "Action required: verify your bank details before Friday's payroll" arrives at the moment she is thinking about her pay. The attacker did not need to be clever, only to be timely. This is why blaming the person who clicked helps nobody: the message was designed to work on a normal, busy person.

### What gives a phishing message away

No single sign proves a message is malicious, but several together do. Look for an unexpected request, especially one that asks you to act quickly. Check that the sender's address matches the name shown, because the display name can be set to anything. Look for a **look-alike domain** such as `examp1e.com`, with a digit in place of a letter, or `example-payroll.com` in place of `example.com`. Hover over a link to see where it really goes, since the visible text and the actual destination can differ. Notice a generic greeting where the real sender would use your name, and an attachment you were not expecting.

Do not assume that a well-written message is safe. Many phishing messages are polished, and attackers now use AI tools to write fluent text in any language. Two harder cases defeat the checklist above. A **compromised real account** sends the message, so the sender address is genuine and may even continue an earlier conversation. And **legitimate services**, such as shared-document links from a real file-sharing site, can carry the bait, so the link looks safe. In these cases the warning signs are in the context rather than in the technical details: a request that does not match how the business works.

### Fake pages and stolen codes

A credential harvesting page copies a real login page closely, and the attacker may relay what the victim types to the real service in real time. If the victim has multi-factor authentication, the attacker may try to capture the code too and use it within seconds. Lesson 7 explains this attack and why **phishing-resistant** methods such as FIDO2 security keys and passkeys matter: they refuse to work on the wrong website.

Defenders classify this as MITRE ATT&CK technique T1566, Phishing, under the Initial Access tactic, with sub-techniques for attachments, links and messages sent through other services. Using the shared names helps when you write reports or compare notes with other teams.

### Layers, because no single control works

Since the attack works on people, and people sometimes make mistakes, a single defence is never enough. The layers are: authentication of senders so spoofed mail is rejected (lesson 3), filtering that blocks known bad content (lesson 4), training so staff recognise the signs, multi-factor authentication so a stolen password alone is not enough, and a quick, easy way to report suspicious mail (lesson 5). Each layer catches some of what the others miss. A message that fools the filter may still be reported by a trained employee, and a user who types a password on a fake page may still be stopped by MFA. Planning for the failure of each layer is what makes the whole defence hold.

### In practice

Check the real link before trusting it. Hover over it, or use a safe analysis tool to see the full address, and compare the domain with the real one:

```text
Shown text:  https://portal.example.com/payroll
Real target: https://portal.example.com.login-check.example.net/payroll
The real domain is example.net, not example.com.
```

To read a web address correctly, find the **registrable domain**: the name just before the top-level ending, in the part of the address before the first single slash. In the example above the address starts with `portal.example.com`, but that is only a subdomain label chain that ends in `.login-check.example.net`, so the registrable domain is `example.net`. The attacker owns that domain and simply put familiar words in front of it.

Then check the context. Was the request expected? Does it match how the business really does this? A payroll change should never arrive as a surprise link. For anything involving money or credentials, ask for **out-of-band confirmation**: contact the person on a number you already hold, never one given in the message.

### Common mistakes

- Believing phishing is always badly written. Many messages are polished.
- Trusting a message because the sender is a real colleague. Their account may be compromised.
- Judging by the display name alone, which anyone can set.
- Blaming the user who clicked. Fast, no-blame reporting catches more attacks than fear does.

### Key ideas

- Phishing is a deceptive message that tries to make a person click, open, reply or pay; spear phishing and whaling are targeted forms, and BEC often has no link at all.
- Attackers want credentials, malware access or money and data.
- It works through urgency, authority, fear and reward on busy people, not through technical skill.
- Warning signs include unexpected requests, mismatched senders, look-alike domains and links that go elsewhere, but compromised real accounts show none of them.
- Defence needs layers: sender authentication, filtering, training, MFA and easy reporting.

### Key terms

- **Phishing**: a deceptive message that tries to get a victim to act against their interest.
- **Spear phishing**: phishing aimed at a specific person or group.
- **BEC**: business email compromise; fraud by impersonating a trusted contact.
- **Credential harvesting**: capturing usernames and passwords on a fake page.
- **Look-alike domain**: a domain that resembles a real one by a small change in spelling.

## Lesson 2: Reading an email header

Dana forwards the payroll message to the security team and asks, "Is this real?" The message in her mail client shows a name, a subject and a body, and every one of those can be faked. The truth is in a part of the message she cannot normally see: the **header**, a list of fields that records who sent it, which servers handled it on the way and what checks your own server made when it arrived. In this lesson you will learn what the important fields mean, which ones you can trust, and how to read them in the right order to reach a decision.

### What a header is and how to see it

Every email has two parts. The body is the text and attachments the reader sees. The header is a set of lines in the form `Name: value`, such as `From`, `To`, `Subject` and `Date`, plus many technical fields added by software. Mail clients hide most of the header. To see all of it, look for a menu option called "View source", "Show original" or "View message details", which differs by product. Copy the whole header into a text file for your case notes.

### Fields that say who sent it

Several fields name a sender, and they do not have to agree. **`From`** is the address the reader sees. It is trivially easy to forge: the sender simply types whatever they like, so it proves nothing on its own. **`Return-Path`**, also called the envelope sender or `MAIL FROM`, is the address bounce messages go to. It is the address that SPF (lesson 3) checks, and it can be different from `From`. **`Reply-To`** says where your reply will go when you press Reply. If `From` shows the payroll team but `Reply-To` points to an unrelated address, that is a classic phishing sign: the attacker wants your answer to come to them.

**`Message-ID`** is a unique tag created by the sending system, and the domain after the `@` often reveals which system really created the message. A message that claims to come from your bank but has a `Message-ID` from a mass-mailing service tells you something.

### The path: Received lines

Each mail server that handles a message adds a **`Received`** line at the top of the header, recording who it got the message from, who it passed it to and when. Because every new line goes on top, the newest is first and the oldest is last. So to follow the path from the origin to your mailbox, you read the `Received` lines **from the bottom up**.

There is a catch you must understand. A sender can write a fake `Received` line before they send the message, and it will sit lower in the header, among the older lines. Only the lines added by servers you trust, which means your own mail system and the providers you know, are reliable. Anything below the first line added by a server you trust is a claim, not evidence. In practice that means you trust the top lines most and treat the lower ones as hints.

### The verdict: Authentication-Results

Your own receiving server checks whether the message really came from where it says and records the result in an **`Authentication-Results`** field. It reports on three checks: SPF, DKIM and DMARC, which lesson 3 explains in full. Each result is `pass`, `fail`, `softfail`, `none` or similar. Since your own system adds this field, it is the most useful single line in the header. A message that fails all three is strongly suspect, though a pass does not prove the message is safe.

Other fields can help. `X-Mailer` or `User-Agent` names the software that created the message, and a "payroll" message made by a bulk marketing tool is odd. `X-Originating-IP` sometimes holds the sender's address. Gateways may add scores for spam or phishing likelihood. The names of these fields vary between vendors, so learn the ones your own system adds. A good rule to hold on to: every field is a claim, except those added by your own mail system.

### Putting it together on one message

Here is a shortened header from Dana's message, using documentation addresses and example domains. Before you read the steps, notice the order in which you should look at it: your own server's verdict first, then the claims the sender made, then the path the message took. Working in that order keeps you from being persuaded by a convincing name or subject before you have seen the evidence.

```text
Return-Path: <bounce@mailer.example.net>
Received: from mx.example.org (mx.example.org [203.0.113.25])
        by mail.corp.example.com; Tue, 15 Dec 2026 09:14:03 +0000
Received: from unknown (host-198-51-100-7.example.net [198.51.100.7])
        by mx.example.org; Tue, 15 Dec 2026 09:14:01 +0000
Authentication-Results: mail.corp.example.com;
        spf=fail smtp.mailfrom=mailer.example.net;
        dkim=none; dmarc=fail header.from=payroll.example.com
From: "Payroll Team" <payroll@payroll.example.com>
Reply-To: <help.desk.payroll@example.org>
Subject: Action required: verify your bank details
```

Read it step by step:

1. The first server to touch the message is at the **bottom**: a host with the address `198.51.100.7`, which is a generic address and not a payroll system.
2. `From` claims `payroll.example.com`, but `Return-Path` is a different domain and `Reply-To` goes to a third.
3. The line from your own server, `mail.corp.example.com`, says SPF failed, there was no DKIM signature and DMARC failed for the `From` domain. This is strong evidence of spoofing.

The conclusion is: not from payroll, spoofed, report as phishing and check who else received it.

### Safe handling while you investigate

You can learn about a sending domain without touching the message's links. Look up its DNS records with `nslookup -type=TXT example.com` or `dig TXT example.com`, and check how recently the domain was registered with a WHOIS lookup, since a domain registered three days ago is suspicious. Keep the evidence intact: copy the full header into your notes, and when you need to pass the message to a colleague, attach it as a file rather than forwarding it, because forwarding rewrites parts of the header. Never open attachments or visit links from the message on your normal workstation while you investigate.

### In practice

Make reading headers a routine. When a message is reported, open the original, find the `Authentication-Results` line from your own server first, then note the three sender fields, then read the `Received` lines from the bottom. Write down your findings in the ticket: the sending IP, the claimed and actual domains, the authentication results and your verdict. Even a thirty-second check like this turns "it looks odd" into evidence you can act on and hand to someone else.

### Common mistakes

- Trusting the `From` line and stopping there.
- Reading `Received` lines top to bottom.
- Trusting header lines that appear below your own server's lines.
- Concluding a message is safe because SPF passed: an attacker can pass SPF for their own look-alike domain.

### Key ideas

- The header records who sent a message, which servers handled it and what checks were made; the body is only what the sender wants you to see.
- `From` is forgeable; compare it with `Return-Path` and `Reply-To`.
- Read `Received` lines from the bottom up, and trust only the ones added by servers you trust.
- `Authentication-Results`, added by your own server, shows SPF, DKIM and DMARC outcomes.
- Every field except those from your own mail system is a claim, not a fact.

### Key terms

- **Header**: the metadata fields of an email.
- **Return-Path**: the envelope sender used for bounces and SPF.
- **Received**: a line added by each mail server that handles the message.
- **Authentication-Results**: the receiving server's record of SPF, DKIM and DMARC checks.
- **Message-ID**: a unique identifier created by the sending system.

## Lesson 3: SPF, DKIM and DMARC explained

When email was designed in the early days of the internet, nobody expected strangers to abuse it, so it has no built-in proof of identity. The server that sends your message simply declares who it is from, and the server that receives it believes what it is told. That is why anyone could send a message that claimed to be from `payroll@example.com`. Three standards, all published in DNS, close this gap. Between them they let a receiver check that a message really came from where it claims, and they let you stop attackers from using your own domain name. In this lesson you will learn what each one checks, how they combine, and how to roll them out without losing real mail.

{{visual:email-auth-checks}}

### SPF: which servers may send for a domain

**SPF**, the Sender Policy Framework (RFC 7208), is a list of the servers allowed to send mail for a domain. The owner publishes the list as a TXT record in DNS. When a message arrives, the receiving server takes the domain from the envelope sender (the `Return-Path` from lesson 2), looks up that domain's SPF record, and checks whether the IP address of the server that delivered the message is on the list. If it is, SPF passes. If not, it fails.

A record might read `v=spf1 ip4:192.0.2.10 include:_spf.mailprovider.example -all`. It says: this is SPF version 1; the address 192.0.2.10 may send; whatever the mail provider's own SPF record allows may also send; and nobody else. That last term, `-all`, is the instruction for everything else. `-all` means hard fail, so reject. `~all` means soft fail, so accept the message but treat it as suspicious. `?all` is neutral, giving no opinion. `+all` would allow everyone and makes the record worthless.

SPF has two weaknesses to know. It allows at most **10 DNS lookups** while it is evaluated, and each `include:` costs one, so a domain that uses many outside services can exceed the limit and get an error. And it breaks on **forwarding**: when a message is forwarded, the new sending server is the forwarder, whose address is not in the original domain's list. SPF also checks only the envelope sender, not the `From` address that the reader sees, which is why SPF alone does not stop the forged `From` of lesson 1.

### DKIM: a signature that proves origin and integrity

**DKIM**, DomainKeys Identified Mail (RFC 6376), works differently. The sending server uses a private key to compute a digital signature over chosen headers and the body of the message, and adds it to the message as a `DKIM-Signature` header. The signature names the domain that signed (`d=`) and a **selector** (`s=`), which says which key was used. The owner publishes the matching public key in DNS at `<selector>._domainkey.<domain>`, for example `sel1._domainkey.example.com`.

The receiver fetches that public key and checks the signature. If it verifies, two things are known: the message was signed by someone holding the private key for that domain, and it has not been changed since. DKIM usually survives forwarding, because the signature travels with the message. It can break if something along the way changes what was signed, such as a mailing list that adds a footer to the body. Like SPF, DKIM alone does not tie the signing domain to the `From` address the reader sees.

### DMARC: tying the checks to the visible address

**DMARC**, Domain-based Message Authentication, Reporting and Conformance, adds the missing link. The owner publishes a policy in DNS at `_dmarc.<domain>`. DMARC requires **alignment**: the domain in the visible `From` address must match the domain that passed SPF, or the domain that signed with DKIM. DMARC passes when at least one of the two passes and is aligned. With relaxed alignment, which is the default, a subdomain of the same organisation counts as a match, and with strict alignment the names must be identical.

The policy tag `p=` tells receivers what to do with a message that fails: `none` means monitor only, `quarantine` means send it to the junk folder, and `reject` means refuse it. The tag `rua=` gives an address where receivers send aggregate reports, by default about once a day (the separate `ri=` tag can change the interval), which show who is sending mail using your domain, whether the mail passed, and which of your senders need fixing.

### Rolling it out without losing real mail

Companies use many systems that send mail as their domain: the main mail platform, a marketing tool, a ticket system, a payment provider. If you jump straight to `reject`, the ones you forgot about will be blocked. The safe sequence is: publish SPF and DKIM for every legitimate sender, publish DMARC with `p=none`, read the reports for a few weeks, fix every legitimate sender that fails, move to `quarantine`, and when the reports are clean move to `reject`. Also protect domains and subdomains that never send mail: give them an SPF record of `v=spf1 -all` and a DMARC policy of `p=reject`, so attackers cannot use them.

### What these checks cannot tell you

SPF, DKIM and DMARC tell you **who sent** a message. They do not tell you whether it is **safe**. A criminal can register `examp1e.com`, set up valid SPF, DKIM and DMARC for it, and send a phishing message that passes every check. A compromised real account also passes. Treat the results as evidence about the sender, to be combined with the content, the context and the gateway's filtering. Large mailbox providers now expect organisations that send bulk email to publish SPF, DKIM and DMARC, so implementing them also helps your own mail reach inboxes.

### In practice

Example DNS records for `example.com` (a documentation domain and address):

```text
example.com.                 TXT  "v=spf1 ip4:192.0.2.10 include:_spf.mailprovider.example -all"
sel1._domainkey.example.com. TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkq...(public key)..."
_dmarc.example.com.          TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@example.com; adkim=r; aspf=r"
```

In the DMARC record, `adkim=r` and `aspf=r` choose relaxed alignment for DKIM and SPF. To check what a domain publishes, query DNS:

```bash
dig +short TXT example.com
dig +short TXT _dmarc.example.com
dig +short TXT sel1._domainkey.example.com
```

`dig +short TXT name` asks for the TXT records of a name and prints only the answers. On Windows, `Resolve-DnsName -Name _dmarc.example.com -Type TXT` does the same job. Now read a result from an `Authentication-Results` header:

```text
spf=pass smtp.mailfrom=billing.example.net
dkim=pass header.d=billing.example.net
dmarc=fail header.from=example.com
```

SPF and DKIM passed, but for `billing.example.net`, while the visible `From` shows `example.com`. The domains are not aligned, so DMARC fails. This pattern is typical of a spoofed message from a sender who has valid authentication for a domain of their own.

### Common mistakes

- Publishing more than one SPF record for a domain. A domain must have only one, or SPF returns an error.
- Going to `p=reject` without first reading reports, so real mail from a forgotten system is blocked.
- Using `+all` or a long, unmaintained list of `include:` entries.
- Forgetting subdomains and domains you own but never send from.
- Treating `dmarc=pass` as proof of a trustworthy message.

### Key ideas

- SPF lists the servers allowed to send for the envelope-sender domain and breaks on forwarding.
- DKIM signs the message so a receiver can verify the signing domain and that nothing changed.
- DMARC requires that the visible `From` domain aligns with a passing SPF or DKIM domain and sets the policy: `none`, `quarantine` or `reject`.
- Roll out in order: monitor with `p=none`, read reports, fix senders, then tighten.
- These checks show who sent a message, not that it is safe.

### Key terms

- **SPF**: a DNS record listing the servers allowed to send for a domain.
- **DKIM**: a signature that proves a message was signed by a domain and not changed.
- **DMARC**: a policy that requires alignment and tells receivers what to do with failures.
- **Alignment**: the visible `From` domain matching the domain that passed SPF or DKIM.
- **Selector**: the label that tells a receiver which DKIM key to look up.

## Lesson 4: Email gateways, link and attachment filtering

Northwind Traders receives about twenty thousand messages a day. No person can read them, and the authentication checks in lesson 3 only say who sent a message, not what it contains. The main automated defence is an **email gateway**: a system that sits in the path of mail and inspects each message before it reaches a mailbox. In this lesson you will learn how mail reaches the gateway, what it checks, how it handles links and attachments, and why it still cannot replace people. A gateway is a safety net with holes, and knowing where the holes are is part of running one.

### How mail reaches the gateway

Mail for your domain is delivered to whichever server your **MX record** names. The MX (mail exchanger) record is a DNS entry that tells the rest of the world where to send mail for your domain. A **secure email gateway (SEG)** is a service or appliance placed first in that path, so the MX record points to it, it filters the message, and only clean mail goes on to the mailbox. Examples include Microsoft Defender for Office 365, Proofpoint and Mimecast. Many organisations also use the filtering built into their mail platform, which works on the mailbox side instead of in front of it.

The fact that the MX record controls the path has a consequence: if the MX record points straight to the mail server, the gateway is bypassed. Attackers who know your mail server's address can also deliver to it directly if it accepts mail from anywhere, so the mail server should be set to accept mail only from the gateway.

### The layers of checking

A gateway applies several checks to each message, one after another. First it looks at the **sender**: the reputation of the sending address and domain, and the SPF, DKIM and DMARC results. Next comes **anti-spam** scoring, which weighs hundreds of features of the message into a likelihood of being unwanted. **Anti-malware** scanning compares attachments with known malicious files and looks for suspicious patterns. **Content rules** check for words, patterns and formats you decide on. **Impersonation protection** looks for a sender that resembles a senior executive or a known supplier, for instance a display name equal to the managing director's, sent from an outside address.

### Attachments

Attachments are a classic delivery route for malware, so gateways control them in layers. The first control is by file type. Block types that run code and have little legitimate use in email, such as `.exe`, `.js`, `.vbs` and `.scr`, and disk image files such as `.iso`. Handle macro-enabled Office files arriving from outside with care, usually by quarantining them, because a macro is a small program inside a document. Password-protected archives cannot be scanned, so gateways typically quarantine them and notify the recipient.

For files that are allowed but not clearly safe, the gateway can use a **sandbox**: an isolated environment where the file is opened and its behaviour is watched. If the document tries to start PowerShell or contact an unknown server, it is blocked. A sandbox adds a delay of a few minutes, and some malware tries to detect that it is being tested and behaves politely, so the sandbox is another layer, not a guarantee.

### Links

Attackers have learned that a link which is clean when the email arrives can turn malicious later: the page is changed after the message has passed the filter. To counter this, gateways **rewrite** each URL so that it points to the gateway's own checking service. When the user clicks, the service checks the destination at that moment and blocks it if it has become dangerous. Gateways also block known malicious sites and can warn on **newly registered domains**, because phishing sites are often only days old.

### Quarantine, banners and outbound mail

Messages the gateway doubts are held in **quarantine** for an administrator or the user to review, rather than delivered or deleted. Review it often: if real mail disappears, people stop trusting the system. A banner such as "External sender" on mail from outside makes an internal-looking name from a stranger easier to notice. The gateway also inspects outgoing mail, where **data loss prevention (DLP)** rules can catch sensitive data, such as card numbers, being sent by mistake or on purpose.

### Gateways make mistakes

A **false positive** blocks a real message, and a **false negative** lets phishing through. Both happen, and tuning the rules to reduce them is part of the job. Never treat delivery as proof that a message is safe: a new campaign, sent from an account with a good reputation, will pass every check. Training, reporting and layered controls remain essential. Keep a record of what the gateway missed and what it wrongly blocked, and review it monthly with the team that runs it. Each missed phishing message is a lesson about which rule to add, and each blocked real message shows which rule is too strict. Without that feedback loop the rules age, while attackers change their methods every week.

### In practice

First check where mail for your domain goes:

```bash
dig +short MX example.com
```

`dig +short MX` asks DNS for the mail exchanger records and prints the server names with their priority numbers. The names should be your gateway's, not your mailbox server. Then write down the filtering policy so it is reviewed and not accidental:

```text
Executables and scripts (.exe .js .vbs .scr)   Block
Macro-enabled files (.docm .xlsm) from outside  Quarantine
Password-protected archives                      Quarantine and notify
Look-alike of a director's name                  Warn banner + quarantine
Links                                            Rewrite and check on click
```

Review the quarantine list every day and release real mail, recording why so the rules can improve. Finally, lock down the mailbox side: block automatic forwarding to outside addresses unless it is approved, because attackers who take over a mailbox often set up a hidden forwarding rule to read mail later.

### Common mistakes

- Leaving the MX record pointing directly to the mailbox server, so mail bypasses the gateway.
- Trusting a message because the gateway delivered it.
- Adding broad allow-lists ("always allow this domain") that attackers can abuse through a compromised account on that domain.
- Never reviewing quarantine, so real mail is lost and users stop trusting the system.

### Key ideas

- A gateway sits first in the mail path, which is set by the MX record, and inspects each message before delivery.
- It layers sender checks, spam scoring, malware scanning, content rules and impersonation protection.
- Attachments are controlled by type, scanned, and sandboxed when doubtful; links are rewritten so they are checked at click time.
- Quarantine, external-sender banners and DLP on outgoing mail complete the picture.
- Gateways have false positives and false negatives and never replace trained staff.

### Key terms

- **MX record**: the DNS record naming the server that receives a domain's mail.
- **Secure email gateway**: a filter that inspects mail before delivery.
- **Sandbox**: an isolated space where a file is run to observe what it does.
- **Quarantine**: a holding area for suspicious messages.
- **DLP**: data loss prevention, rules that detect sensitive data leaving the organisation.

## Lesson 5: Handling and reporting a phishing email

At 09:20 Dana reports the fake payroll message. By 09:40 the security team has found that it went to 340 people, that 12 opened it, and that two typed their passwords on the fake page. What happens in the next hour decides whether this is a small incident or a large one. This lesson gives you a calm, repeatable process for a reported phishing message: collect it, analyse it safely, find everyone who received it, contain it, deal with anyone who acted on it, and tell people. Speed and a consistent method matter more than certainty, because you can keep investigating after you have stopped the spread.

### Make reporting easy, and thank the reporter

The first condition for catching phishing quickly is that people report it. Give staff one obvious way: a "Report phishing" button in the mail client, or a shared mailbox such as `phishing@` at your domain. Thank everyone who reports, including those who report harmless mail. A person who is thanked reports the next one; a person who is scolded for a false alarm, or for clicking, stays silent and the attack goes unseen. Measure the success of training by the **reporting rate and speed** more than by the click rate.

### Triage: how serious is this report?

Each report goes into one of three groups. Some are harmless spam or marketing. Some are phishing attempts that nobody acted on. And some are messages that someone **clicked, opened or answered**, which are incidents and need an incident response. Sorting quickly, by checking whether the report says the person did anything, directs your effort to where it is needed. When in doubt, ask the person, and make clear that you are not blaming them. The question to ask is simple and neutral: did you click the link, open the file or reply? Record the answer and the time, because the order of events matters when you later decide how far the attacker could have got.

### Analyse safely

Read the header as lesson 2 showed. Then examine links and attachments in an isolated analysis tool or sandbox, not on a normal workstation, because opening them there could infect it. The aim is to collect **indicators of compromise (IOCs)**: the sender address, the sending IP address, the subject line, the domains in the links, and the hashes of any files. These let you search for the same campaign elsewhere and block it. You can check indicators against reputation services and against your own logs, for example to see whether anyone's computer contacted the link's domain.

### Scope: who else received it?

One report usually means more recipients. Search the mail system for every message with the same sender, subject or link, and list the recipients. Most platforms can then **purge** the message, which removes it from all those mailboxes, and the sooner you do so, the fewer people can click. Keep the list: it tells you whom to warn and whom to check for compromise. Cross-check it against the web proxy or DNS logs to see which recipients actually visited the link, since those are the people most likely to have entered a password, and begin your checks with them rather than with all 340 recipients.

### Contain

Stop the campaign from working. Block the sender address and the sending domain at the email gateway. Block the link domain at the web proxy or DNS filter, so that people cannot reach the fake page even if the message is already read. Block file hashes in endpoint protection. Attackers often rotate their addresses, so blocking the first sender is not enough; use the indicators you collected from every variation. Contain in a sensible order: purge first, because that removes the bait from mailboxes, then block the link domain, because that stops people who already read the message, and then block the sender. Note each block with the time it was applied so the ticket shows how quickly you acted.

### If someone acted

When a person entered a password on the fake page, assume the attacker has it and act at once. Reset the password, then revoke their active sessions and tokens, because a stolen session continues to work after a password change. Check the account's MFA registrations in case the attacker added their own method. Check for **mailbox rules**: attackers create rules that forward or hide mail, and they survive a password reset. Review the sign-in logs for unusual locations and times. If someone opened an attachment, isolate the device and follow your malware procedure. If personal or financial data may have been lost, tell the person responsible for data protection and compliance, because rules about reporting breaches have deadlines.

### Communicate and record

Warn staff with a short, plain notice that says what the message looks like and what to do. Do not include a live link, and do not copy the attacker's wording in a way that makes the notice look like another phishing message. Record the case in the ticket: the times, the evidence, the actions taken and the result. Report externally where it helps: forward the message to your email provider's abuse contact or a national reporting service, and tell the organisation being impersonated. Finally, **improve**. If the message got through, ask why, and tune a filter, tighten DMARC or adjust training.

### In practice

Follow the same checklist each time:

```text
1. Collect: get the original message as an attachment, with full headers.
2. Analyse: check From, Return-Path, Reply-To, Authentication-Results, links, files.
3. Scope: search all mailboxes for the same sender, subject and URL.
4. Contain: purge the message, block sender, domain, URL and hashes.
5. Check impact: who clicked or replied? Reset passwords, revoke sessions.
6. Inform: send the staff notice; update the ticket.
7. Improve: tune filters, update DMARC or training if a gap showed up.
```

A short staff notice could read:

```text
Subject: Warning - fake payroll email

A message titled "Action required: verify your bank details" is going around.
It is NOT from Payroll. If you received it, do not click anything.
Use the Report Phishing button, then delete it.
If you already clicked or typed a password, call the service desk now: ext. 1000.
```

In Microsoft 365 you can block a sender or domain with the Tenant Allow/Block List in the Microsoft Defender portal (Microsoft treats such messages as high confidence phishing and quarantines them), or in your gateway's block list; the exact steps depend on your platform, so check your vendor's documentation.

### Common mistakes

- Deleting the message and telling nobody, so other staff are left exposed.
- Forwarding the suspicious message to colleagues as normal email "to look at".
- Clicking links to test them from a normal computer.
- Resetting the password but leaving a hidden forwarding rule or an active session in place.
- Only blocking the first sender address when the campaign uses many.

### Key ideas

- Make reporting easy and respond to reporters with thanks, never blame.
- Triage into spam, unacted phishing and acted-on messages; the last needs incident response.
- Analyse in an isolated tool and collect IOCs: sender, IP, subject, link domains and hashes.
- Scope by searching for every recipient and purge the message from all mailboxes.
- Contain at the gateway, proxy or DNS filter and endpoint protection.
- For anyone who acted: reset the password, revoke sessions, check MFA methods and mailbox rules, and review sign-in logs.

### Key terms

- **Triage**: sorting reports by how serious they are.
- **IOC**: an indicator of compromise, such as a sender, URL or file hash.
- **Purge**: removing a message from every mailbox it reached.
- **Mailbox rule**: an automatic action in a mailbox, which attackers can abuse to hide or forward mail.
- **Scope**: finding every person or system affected by an incident.

## Lesson 6: Business email compromise and invoice fraud

On a Thursday afternoon a finance clerk at Northwind Traders receives a message from the managing director: "I am in a meeting and cannot talk. I need you to pay this invoice today, it is confidential." The invoice names a new bank account. Nothing in the message is a virus, and every technical filter lets it through. If the clerk pays, the money is gone. **Business email compromise (BEC)** is fraud that uses ordinary-looking email to move money or data, and it causes some of the largest losses of any cyber crime. In this lesson you will learn the common patterns, the two ways attackers get in, how to recognise a taken-over mailbox, and the process controls that stop the fraud even when the email is perfect.

### The common patterns

BEC comes in a few repeated forms. In the **executive request**, the attacker imitates a senior person and asks an employee to make an urgent transfer or to buy gift cards and send the codes. In **supplier bank-detail change**, a message that seems to come from a regular supplier says its bank account has changed and asks that future payments go to the new one. In **payroll diversion**, a message from "an employee" asks the payroll team to send their salary to a new account. And in **invoice fraud**, a real invoice is altered, or a fake one made, so the money goes to the attacker. The details differ; the shape is always a request to send money or sensitive information, with pressure to do it quickly and quietly.

### Two ways in

An attacker can reach the victim in two ways, and they call for different defences. The first is **imitation**. The attacker creates a message that looks as if it came from the real person, using a look-alike domain such as `examp1e.com` or by changing the display name. This is the kind that SPF, DKIM and DMARC and the gateway's impersonation checks can often catch, because the message does not truly come from your domain.

The second is **mailbox takeover**. The attacker steals a real employee's or supplier's password, often through a phishing page, and writes from the genuine account. The message therefore passes SPF, DKIM and DMARC, and it comes from the correct address. This is much harder to spot, and it is why the technical checks of lesson 3 cannot be the only defence.

### What a taken-over mailbox looks like

Attackers who take over a mailbox often hide their tracks. They create **mailbox rules** that forward copies of mail to an outside address, or move replies to a rarely used folder or delete them, so that the real owner does not see the replies to the fraudulent messages. They read the mailbox, learn how the company talks and who pays whom, and then join an existing invoice conversation at the moment payment is due, writing in the same style as the real person. Signs include a rule the owner does not remember creating, sign-ins from unusual places, and replies in a thread that the owner says they never wrote.

### Pressure is the tell

Since the message itself may be technically perfect, the most reliable signal is the behaviour it asks for. Look for urgency ("today", "before the meeting"), secrecy ("do not discuss this with anyone"), a request to move the conversation to personal email or text, and any departure from the normal process. A real managing director who needs a payment urgently can follow the payment procedure, and a request that asks you to skip the procedure is itself suspicious. In our example, the managing director rarely emails the finance clerk directly about payments, writes with more formality than usual and gives a new account number. Each of those is small on its own; together they are a pattern the clerk can learn to notice.

### Controls that work

BEC is stopped by process more than by technology. The key controls are listed below. They work together, because each one covers a weakness in the others: verification defeats a perfect forgery, dual approval defeats a fooled clerk, and the written rule gives the clerk the confidence to say no even to someone senior. None of them needs special software, which is why they are cheap and why they are so often missing. Start by writing down how your organisation changes a supplier's bank details today, then add the checks that are missing.

- **Call-back verification**: any change to bank details, or a new payee, is confirmed by phoning the person or supplier on a number already held in your records, never one in the email.
- **Dual approval**: no single person can both create and approve a payment, so a fraudster has to fool two people.
- **A written rule** that bank-detail changes can only be made through a defined process, so staff can point to the rule when pressed.
- **External sender banners** and impersonation warnings, which help catch the imitation form.
- **MFA and monitoring on mailboxes**, which make takeover harder and spot the rules it creates.

If a fraudulent payment has been made, act at once. Call the bank the same day and ask for a recall: the chance of recovering money falls quickly as time passes.

### In practice

Give finance a short check they can follow every time:

```text
1. Is this a change to bank details, a new payee or an unusual amount? If yes, verify.
2. Do not reply to the email or use a phone number in it.
3. Call the supplier on the number already held in your records.
4. Get a second person to approve the change.
5. Log who verified, when, and how.
6. If the checks fail, report it as phishing and tell the bank at once to try to recall the payment.
```

For a suspected mailbox takeover, an administrator can list the inbox rules in Exchange Online PowerShell:

```powershell
Get-InboxRule -Mailbox user@example.com |
  Select-Object Name, Enabled, ForwardTo, ForwardAsAttachmentTo, RedirectTo, DeleteMessage
```

`Get-InboxRule` lists the rules in a mailbox, and `Select-Object` picks the properties that matter. Forwarding or redirecting to an address outside the company, or deleting messages, deserves a close look. Then reset the password, revoke active sessions, check the MFA methods for any the user did not add, and review the recent sign-ins.

### Common mistakes

- Verifying a bank change by replying to the same email or calling the number written in it.
- Trusting a message because it "passed" authentication: a compromised real account passes.
- Letting one person both create and approve a payment.
- Resetting a compromised password but leaving forwarding rules and sessions in place.
- Delaying the call to the bank: recall chances fall quickly with time, so contact them the same day.

### Key ideas

- BEC is fraud by email, usually with no link or attachment, so filters have little to catch.
- Common forms are the executive request, supplier bank-detail change, payroll diversion and invoice fraud.
- The attacker either imitates a sender or takes over a real mailbox; the second passes every authentication check.
- Taken-over mailboxes often carry hidden forwarding or delete rules.
- The defence is process: call-back verification on known numbers, dual approval, a written rule for bank changes, and prompt contact with the bank.

### Key terms

- **BEC**: business email compromise, fraud carried out by impersonating or taking over a business email account.
- **Invoice fraud**: a fake or altered invoice, or fake bank details, used to redirect a payment.
- **Look-alike domain**: a domain that resembles a real one by a small change in spelling.
- **Call-back verification**: confirming a request through a contact detail you already trusted.
- **Dual approval**: requiring two different people to authorise a payment.

## Lesson 7: Adversary-in-the-middle phishing kits and phishing-resistant MFA

Multi-factor authentication (MFA) asks for something more than a password, such as a code or an approval on a phone, and it stops most password theft. A stolen password alone no longer opens the door. Attackers noticed, and some phishing kits are now built to get around it. In this lesson you will learn how an adversary-in-the-middle (AiTM) kit works, why ordinary MFA does not stop it, what does, and how to respond when someone has been caught. You need the earlier lessons on credential harvesting and on how sessions work: after you sign in, a service gives your browser a **session token**, a small piece of proof that you are signed in, so that you do not have to sign in again on every page.

### How an AiTM phishing kit works

In a simple credential-harvesting attack the fake page just stores what you type. With MFA that fails, because the attacker would also need the code, and it expires. An AiTM kit solves this by acting as a **reverse proxy**: a server that stands between the victim and the real sign-in page and relays everything in both directions.

Follow the diagram. The victim clicks a link to the attacker's server, whose address is a look-alike. The server fetches the real sign-in page from the real service and shows it to the victim, so everything looks and behaves genuinely. The victim types a password, which the proxy passes on to the real service. The real service asks for MFA, and the proxy shows the prompt to the victim. The victim enters the code or approves the push on their phone. The proxy passes that to the real service too, and the real service signs the user in and issues a session token. The proxy keeps a copy of that token. The attacker then loads it into their own browser, from another address, and is signed in as the victim without needing the password or a new MFA approval.

{{visual:aitm-token-replay}}

The victim's experience is normal: they signed in and may land on the real page at the end. The sign-in log shows a successful, MFA-protected sign-in, followed by use of the same session from a different place.

### Which MFA fails and which resists

An AiTM kit can relay anything that a human types or approves on the page. That covers codes sent by text message, one-time codes from an authenticator app, and push approvals on a phone. Number matching, where the user must enter a number shown on the sign-in screen into the app, makes careless approvals less likely, but it does not stop a relayed sign-in, because the number is shown on the relayed page too. These methods are still much better than a password alone and block a lot of ordinary attacks. They just do not stop this one.

**Phishing-resistant MFA** does. It includes **FIDO2** security keys, **passkeys** and certificate-based authentication. The reason is that these methods use public-key cryptography that is **bound to the website's domain**. When a security key signs in, it signs a challenge together with the real domain name of the site asking. A look-alike domain asks with a different name, so the key either does not recognise it or produces a signature that the real service will never accept. There is no code for the victim to type and nothing useful to relay. The user cannot be tricked into giving it away, because they never hold a secret to hand over.

### Layers around the sign-in

Even with strong MFA, reduce what a stolen token can do. **Conditional access** policies can require that the device is managed and compliant, so a token replayed from the attacker's own computer is refused. Keep session lifetimes short for sensitive roles. Turn on sign-in risk detection, which looks at signals such as an impossible change of location. Limit what the account can do in the first place, using the least-privilege ideas from earlier modules. An account that can only read its own mail and files loses far less to a stolen token than an administrator account that can change every user's settings, which is another reason to protect the most privileged accounts with the strongest methods first.

### Detection signals

You can often catch AiTM by what happens after the sign-in. Watch for a sign-in from a new location or device straight after a user clicked a link, a session token used from a different IP address than the one that signed in, new MFA methods added to the account (attackers register their own), new mailbox rules, and new application consents. Alerts built on these signals give you a chance to act within minutes. The most useful single question is whether two sign-in events that belong to the same session come from different addresses or countries within a short time. Make sure the logs that answer it are kept long enough, because incidents are often noticed days after the sign-in happened.

### Responding when MFA was used

If a user reports they entered their credentials and approved MFA on a page that looked odd, treat the account as compromised even though MFA was used. A password reset alone is not enough, because the stolen token still works until it expires or is revoked. You must revoke the sessions. In Microsoft Entra ID this is done from the user's page in the admin centre or with the Microsoft Graph PowerShell command `Revoke-MgUserSignInSession`. After that, check the sign-in log, the registered MFA methods, mailbox rules and application consents, as the checklist below lists.

### Rolling out phishing-resistant MFA

Move to security keys or passkeys in order of risk: administrators and finance staff first, because their accounts are the most valuable. Plan for failure: people lose keys, so provide a way to register at least two, and keep a documented **break-glass account**, an emergency administrator account with its own strong protection that is not tied to one person's key, for the case where everything else is lost. Training still matters. The habit of using a bookmarked sign-in page and checking the address bar helps against every kind of phishing, including the kinds that defeat the technical controls.

### In practice

When a user reports an odd sign-in page after entering credentials and approving MFA:

```text
1. Revoke all sessions and refresh tokens for the account.
2. Reset the password.
3. Review the sign-in log for the user's IP address, device and time of use.
4. Check registered MFA methods and remove any the user did not add.
5. Check mailbox rules, forwarding, and OAuth app consents.
6. Block the phishing domain and search other mailboxes for the same link.
```

Do the steps in this order, because revoking sessions first cuts off the attacker before you start reading logs. Record the times so you can state later how long the attacker had access.

### Common mistakes

- Saying "we have MFA, so phishing is solved".
- Resetting only the password and leaving a stolen session token valid.
- Assuming an approved push means the user signed in to the real site.
- Rolling out security keys without a recovery plan for lost keys.
- Not checking for newly registered MFA methods after an incident.

### Key ideas

- An AiTM kit is a reverse proxy that relays a live sign-in to the real service and keeps the session token it receives.
- SMS codes, app codes and push approvals can all be relayed, even with number matching.
- Phishing-resistant MFA, such as FIDO2 keys and passkeys, is bound to the real domain and gives a look-alike site nothing usable.
- Conditional access, short sessions and risk detection limit what a stolen token can do.
- After a suspected AiTM sign-in, revoke sessions as well as resetting the password, and check MFA methods, mailbox rules and app consents.

### Key terms

- **AiTM**: adversary-in-the-middle, a phishing method that relays a live sign-in to capture the session token.
- **Session token**: proof of sign-in that a service issues, which can be reused until it expires or is revoked.
- **FIDO2 / passkey**: a standard for sign-in with a cryptographic key bound to the genuine website's domain.
- **Phishing-resistant MFA**: MFA that cannot be relayed from a fake site.
- **Break-glass account**: an emergency administrator account kept for when normal sign-in methods fail.
