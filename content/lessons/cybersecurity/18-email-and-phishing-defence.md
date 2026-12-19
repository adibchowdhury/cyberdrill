# Module 18: Email and Phishing Defence

Email is still the most common way into an organisation. One convincing message can steal a password, install malware or trick finance into paying a fake invoice. This module teaches how phishing works and why it succeeds, how to read an email header, how SPF, DKIM and DMARC prove who sent a message, how email gateways filter links and attachments, and how to handle and report a suspicious email. It focuses on defence: spotting, analysing and stopping phishing in your own organisation.

## Lesson 1: How phishing works and why it succeeds

Phishing is a message that pretends to come from someone trusted, to make the reader click, open, reply or pay. It works because it targets people, not software, and people are busy.

### Key ideas
- **Phishing** is mass or semi-targeted email. **Spear phishing** is aimed at one person or team, using details such as their job or manager. **Whaling** targets senior staff. **Smishing** uses SMS and **vishing** uses phone calls.
- **Business email compromise (BEC)** is fraud by email, often with no link or attachment: a fake request from a boss or supplier to change bank details or buy gift cards. It can cause large financial losses.
- Common goals: steal credentials with a fake sign-in page, deliver malware through an attachment or link, or trick someone into a payment or data transfer.
- Phishing succeeds by creating **urgency** ("your account will be closed today"), **authority** ("from the CEO"), **fear** or **reward**. These are the same pressure tactics covered in the social engineering module.
- Typical **signs**: an unexpected request, a sender address that does not match the display name, a look-alike domain (`examp1e.com`), a link whose real destination differs from its text, a generic greeting, and an attachment you did not expect.
- Attackers often use **look-alike domains**, **compromised real accounts** (hard to spot, because the sender is genuine) and **legitimate services** such as shared-document links, so the link itself looks safe.
- **Credential harvesting** pages copy a real login page. The attack may also try to capture an MFA code in real time, which is why phishing-resistant methods such as FIDO2 security keys and passkeys matter.
- In MITRE ATT&CK, phishing is the technique T1566 (Initial Access), with sub-techniques for attachments, links and messages through services.
- No single control stops it. Defence has layers: authentication of senders, filtering, training, MFA and a quick way to report.

### In practice
- Check the **real** link before trusting it. Hover over it, or in a safe analysis tool view the full URL, and compare the domain to the real one:

```text
Shown text:  https://portal.example.com/payroll
Real target: https://portal.example.com.login-check.example.net/payroll
The real domain is example.net, not example.com.
```

- In a URL, the **registrable domain** decides who owns it: the name just before the top-level domain, in the part before the first single `/`. In the example above that is `example.net`.
- Look at the context: Was it expected? Does the request match how the business really does this? A payroll change should never arrive as a surprise link.
- Ask for **out-of-band confirmation** for money or credentials: call the person on a known number, not one in the email.

### Common mistakes
- Believing phishing is always badly written. Many messages are polished and some are written with AI tools.
- Trusting a message because the sender is a real colleague. Their account may be compromised.
- Judging by the display name alone, which anyone can set.
- Blaming the user who clicked. Fast, no-blame reporting catches more attacks than fear does.

### Key terms
- **Phishing**: a deceptive message that tries to get a victim to act against their interest.
- **Spear phishing**: phishing aimed at a specific person or group.
- **BEC**: business email compromise; fraud by impersonating a trusted contact.
- **Credential harvesting**: capturing usernames and passwords on a fake page.

## Lesson 2: Reading an email header

The text you see in a mail client is only part of a message. The **header** is a list of fields that records who sent it, which servers handled it and what checks they made. Analysts read it to decide whether a message is genuine.

### Key ideas
- Every message has a header (fields such as `From`, `To`, `Subject`, `Date`) and a body. Most clients hide the full header; look for "View source", "Show original" or "View message details".
- **`From`** is the address shown to the reader. It is easy to forge, so it proves nothing alone.
- **`Return-Path`** (also called the envelope sender or `MAIL FROM`) is where bounces go. SPF checks this address, and it can differ from `From`.
- **`Reply-To`** is where your reply goes. A mismatch between `From` and `Reply-To` is a classic phishing sign.
- **`Received`** lines are added by each server that handles the message. The **newest is at the top**, so read them **from the bottom up** to follow the path from origin to your mailbox. Only the lines added by servers you trust are reliable, because a sender can add fake ones lower down.
- **`Message-ID`** is a unique identifier; its domain often reveals the real sending system.
- **`Authentication-Results`** is added by your receiving server and shows the SPF, DKIM and DMARC results (`pass`, `fail`, `softfail`, `none`).
- Useful extras: `X-Mailer` or `User-Agent` (sending software), `X-Originating-IP` (not always present), and any gateway score fields such as spam or phishing ratings. Names vary between vendors.
- Treat all header fields except those added by **your own** mail system as claims, not facts.

### In practice
Here is a shortened header using documentation addresses and example domains:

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

Reading it:
1. The first server to touch the message is at the **bottom**: a host at `198.51.100.7`, not a payroll system.
2. `From` claims `payroll.example.com`, but `Return-Path` is a different domain and `Reply-To` goes to a third.
3. SPF failed, there is no DKIM signature and DMARC failed for the `From` domain. This is strong evidence of spoofing.

Practical steps:
- Look up a sending address or domain in a safe way, for example `nslookup -type=TXT example.com` or `dig TXT example.com`, and check the domain's age with a WHOIS lookup.
- Copy the full header into a text file in your case notes. Do not forward a suspicious message to others as normal mail; attach it as a file.
- Never open attachments or visit links from the message on your normal workstation while investigating.

### Common mistakes
- Trusting the `From` line and stopping there.
- Reading `Received` lines top to bottom.
- Trusting header lines that appear below your own server's lines.
- Concluding a message is safe because SPF passed: an attacker can pass SPF for their own look-alike domain.

### Key terms
- **Header**: the metadata fields of an email.
- **Return-Path**: the envelope sender used for bounces and SPF.
- **Received**: a line added by each mail server that handles the message.
- **Authentication-Results**: the receiving server's record of SPF, DKIM and DMARC checks.

## Lesson 3: SPF, DKIM and DMARC explained

Email was designed with no proof of identity, so anyone could put any address in `From`. Three DNS-based standards close that gap. They protect your domain from being spoofed and help you decide whether to trust incoming mail.

{{visual:email-auth-checks}}

### Key ideas
- **SPF (Sender Policy Framework)** lists which servers may send mail for a domain, in a DNS TXT record. The receiver checks whether the sending IP address is on the list for the **envelope sender** domain. It is defined in RFC 7208.
- An SPF record ends with a rule for everything else: `-all` (hard fail: reject), `~all` (soft fail: treat as suspicious) or `?all` (neutral). SPF allows only **10 DNS lookups** while it is evaluated; going over gives an error.
- SPF breaks when a message is **forwarded**, because the forwarder's IP is not in the original domain's list.
- **DKIM (DomainKeys Identified Mail)** adds a digital signature to the message. The sending server signs chosen headers and the body with a private key. The receiver finds the public key in DNS, at `<selector>._domainkey.<domain>`, and checks the signature. A valid signature shows the message was not altered and that the signing domain authorised it. It is defined in RFC 6376.
- DKIM usually survives forwarding but can break if a system changes the body, for example by adding a footer.
- **DMARC (Domain-based Message Authentication, Reporting and Conformance)** ties them together. It publishes a policy at `_dmarc.<domain>` and requires **alignment**: the domain in `From` must match the domain that passed SPF or DKIM. DMARC passes when at least one of the two passes **and** is aligned.
- The DMARC policy `p=` says what to do with failures: `none` (monitor only), `quarantine` (send to junk) or `reject` (refuse). The `rua=` tag sets an address for aggregate reports, which show who is sending mail as your domain.
- The usual rollout: start with `p=none` and read the reports, fix the legitimate senders (marketing tools, ticket systems), then move to `quarantine` and finally `reject`.
- None of these tell you a message is **safe**. They tell you who sent it. A criminal can authenticate a look-alike domain they own.
- Large mailbox providers now expect bulk senders to publish SPF, DKIM and DMARC.

### In practice
Example DNS records for `example.com` (documentation domain and address):

```text
example.com.                 TXT  "v=spf1 ip4:192.0.2.10 include:_spf.mailprovider.example -all"
sel1._domainkey.example.com. TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkq...(public key)..."
_dmarc.example.com.          TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@example.com; adkim=r; aspf=r"
```

Check the records of a domain from a command line:

```bash
dig +short TXT example.com
dig +short TXT _dmarc.example.com
dig +short TXT sel1._domainkey.example.com
```

On Windows, the PowerShell equivalent is:

```powershell
Resolve-DnsName -Name _dmarc.example.com -Type TXT
```

Read a result in the `Authentication-Results` header:

```text
spf=pass smtp.mailfrom=billing.example.net
dkim=pass header.d=billing.example.net
dmarc=fail header.from=example.com
```

SPF and DKIM passed, but for `billing.example.net`, while `From` shows `example.com`. They are not aligned, so DMARC fails. This pattern is typical of a spoofed message from a sender with their own valid setup.

### Common mistakes
- Publishing more than one SPF record for a domain. A domain must have only one, or SPF returns an error.
- Going to `p=reject` without first reading reports, so real mail from a forgotten system is blocked.
- Using `+all` or a long, unmaintained list of `include:` entries.
- Forgetting **subdomains** and domains you own but never send from. Parked domains should publish a "send nothing" SPF record (`v=spf1 -all`) and a DMARC `p=reject`.
- Treating `dmarc=pass` as proof of a trustworthy message.

### Key terms
- **SPF**: a DNS record listing the servers allowed to send for a domain.
- **DKIM**: a signature that proves a message was signed by a domain and not changed.
- **DMARC**: a policy that requires alignment and tells receivers what to do with failures.
- **Alignment**: the visible `From` domain matching the domain that passed SPF or DKIM.

## Lesson 4: Email gateways, link and attachment filtering

An email gateway sits in the path of incoming and outgoing mail and inspects it before delivery. It is the main automated defence against phishing and malware by email.

### Key ideas
- A **secure email gateway (SEG)** can be a service (such as Microsoft Defender for Office 365, Proofpoint or Mimecast) or an appliance. Many organisations also use built-in filtering in their mail platform.
- Mail flows through the **MX record**: the DNS record that tells the world where to deliver mail for your domain. Pointing MX at the gateway makes it the first stop.
- Filtering layers: sender reputation and **authentication checks** (SPF, DKIM, DMARC), **anti-spam** scoring, **anti-malware** scanning, **content rules** and **impersonation protection**, which flags a sender who looks like an executive or a known supplier.
- **Attachment controls**: block dangerous file types (such as `.exe`, `.js`, `.vbs`, `.iso` and macro-enabled Office files from outside), scan the rest, and open suspicious files in a **sandbox** (an isolated environment) to watch their behaviour.
- **Link controls**: rewrite URLs so they are checked **when clicked** and not only on arrival, because a page can change after delivery. Block known malicious sites and warn on newly registered domains.
- Quarantine: suspicious messages are held for an admin or the user to review, instead of being delivered or deleted.
- Mark messages from outside with a banner such as "External sender", so staff notice when an internal-looking name comes from outside.
- **Data loss prevention (DLP)** rules on outgoing mail can catch sensitive data being sent out in error or on purpose.
- Gateways make mistakes. A **false positive** blocks real mail; a **false negative** lets phishing through. Monitoring and tuning are part of the job, and a gateway never replaces trained staff.

### In practice
- Check where mail for a domain is delivered:

```bash
dig +short MX example.com
```

- Write a short filtering policy:

```text
Executables and scripts (.exe .js .vbs .scr)   Block
Macro-enabled files (.docm .xlsm) from outside  Quarantine
Password-protected archives                      Quarantine and notify
Look-alike of a director's name                  Warn banner + quarantine
Links                                            Rewrite and check on click
```

- Review the quarantine list every day and release real mail. Record why, so rules can be improved.
- Lock the mail system itself: block automatic forwarding to outside addresses unless approved, since attackers use hidden forwarding rules after a mailbox is taken over.

### Common mistakes
- Leaving the MX record pointing directly to the mailbox server, so mail bypasses the gateway.
- Trusting a message because the gateway delivered it.
- Adding broad allow-lists ("always allow this domain") that attackers can abuse by using a compromised account on that domain.
- Never reviewing quarantine, so real mail is lost and users stop trusting the system.

### Key terms
- **MX record**: the DNS record naming the server that receives a domain's mail.
- **Secure email gateway**: a filter that inspects mail before delivery.
- **Sandbox**: an isolated space where a file is run to observe what it does.
- **Quarantine**: a holding area for suspicious messages.

## Lesson 5: Handling and reporting a phishing email

When a suspicious message arrives, speed and a consistent process matter more than certainty. The aim is to confirm it, contain it, tell people and learn from it.

### Key ideas
- Make reporting **easy**: a "Report phishing" button in the mail client or a shared mailbox such as `phishing@` your domain. Thank people who report, including false alarms.
- **Triage** each report into: harmless spam, a phishing attempt that nobody acted on, or a message someone **clicked, opened or answered**. The third needs an incident response.
- **Analyse safely**: read the header, check the sender domain, and inspect links and attachments in an isolated tool, not on a normal workstation. Check indicators against reputation services and your own logs.
- **Indicators of compromise (IOCs)** from the message: sender address, sending IP, subject, link domains, file hashes. They let you search for the same campaign elsewhere.
- **Scope**: search the mail system for every recipient of the same message. Remove it from their mailboxes (most platforms support a search-and-purge).
- **Contain**: block the sender and the link domain at the gateway and the web proxy or DNS filter, and block file hashes in endpoint protection.
- **If someone clicked or entered a password:** reset the password, revoke their active sessions and tokens, check MFA registrations and **mailbox rules** (for hidden forwarding), and review sign-in logs for unusual locations. If an attachment was opened, isolate the device and follow the malware procedure.
- **Communicate**: warn staff with a short, plain notice. Say what the message looks like and what to do. Do not include a live link.
- **Record** the case in the ticket: times, evidence, actions and the result. If personal or financial data may have been lost, tell the person responsible for data protection and compliance.
- Report externally when useful: forward to your provider's abuse contact or national reporting service, and report brand impersonation to the impersonated organisation.
- Phishing simulations and short training help, but the measure of success is the **reporting rate and speed** more than the click rate.

### In practice
A response checklist for a reported message:

```text
1. Collect: get the original message as an attachment, with full headers.
2. Analyse: check From, Return-Path, Reply-To, Authentication-Results, links, files.
3. Scope: search all mailboxes for the same sender, subject and URL.
4. Contain: purge the message, block sender, domain, URL and hashes.
5. Check impact: who clicked or replied? Reset passwords, revoke sessions.
6. Inform: send the staff notice; update the ticket.
7. Improve: tune filters, update DMARC or training if a gap showed up.
```

A short staff notice:

```text
Subject: Warning - fake payroll email

A message titled "Action required: verify your bank details" is going around.
It is NOT from Payroll. If you received it, do not click anything.
Use the Report Phishing button, then delete it.
If you already clicked or typed a password, call the service desk now: ext. 1000.
```

Block a sender in Microsoft 365 with the Tenant Allow/Block List in Defender, or in your gateway's block list. The exact steps depend on your platform, so check your vendor's documentation.

### Common mistakes
- Deleting the message and telling nobody, so other staff are left exposed.
- Forwarding the suspicious message to colleagues as normal email "to look at".
- Clicking links to test them from a normal computer.
- Resetting the password but leaving a hidden forwarding rule or an active session in place.
- Only blocking the first sender address when the campaign uses many.

### Key terms
- **Triage**: sorting reports by how serious they are.
- **IOC**: an indicator of compromise, such as a sender, URL or file hash.
- **Purge**: removing a message from every mailbox it reached.
- **Mailbox rule**: an automatic action in a mailbox, which attackers can abuse to hide or forward mail.

## Lesson 6: Business email compromise and invoice fraud

Business email compromise (BEC) is fraud that uses ordinary-looking email to move money or data. There is often no link and no attachment, so filters that look for malware have little to catch. The defence is mostly process: a payment is never trusted because an email asked for it.

### Key ideas
- **Common patterns:** a fake executive asking for an urgent transfer or gift cards, a supplier "changing bank details", a payroll change request from a "staff member", and a forged or altered invoice.
- **Two ways in:** the attacker either spoofs or imitates the sender (a look-alike domain such as `examp1e.com`, or a changed display name), or genuinely takes over a mailbox and writes from the real account. The second is harder to spot because the message passes SPF, DKIM and DMARC.
- **Takeover signs:** attackers often create hidden **mailbox rules** that forward or delete mail, so the real owner does not see replies. They also join an existing invoice thread at the moment payment is due.
- **Pressure is the tell:** urgency, secrecy ("do not discuss this"), a request to move to personal email or text, and a change from the usual process.
- **Controls that work:** call-back verification, dual approval for payments, a rule that bank detail changes are confirmed through a known contact, and warning banners on external mail.

### In practice
A payment-change check that finance can follow every time:

```text
1. Is this a change to bank details, a new payee or an unusual amount? If yes, verify.
2. Do not reply to the email or use a phone number in it.
3. Call the supplier on the number already held in your records.
4. Get a second person to approve the change.
5. Log who verified, when, and how.
6. If the checks fail, report it as phishing and tell the bank at once to try to recall the payment.
```

For a suspected mailbox takeover, look for rules the owner did not create. In Exchange Online PowerShell, an administrator can list a mailbox's inbox rules:

```powershell
Get-InboxRule -Mailbox user@example.com |
  Select-Object Name, Enabled, ForwardTo, ForwardAsAttachmentTo, DeleteMessage
```

Rules that forward outside the company or delete mail deserve a close look. Then reset the password, revoke active sessions, check MFA methods for ones the user did not add, and review recent sign-ins.

### Common mistakes
- Verifying a bank change by replying to the same email or calling the number written in it.
- Trusting a message because it "passed" authentication: a compromised real account passes.
- Letting one person both create and approve a payment.
- Resetting a compromised password but leaving forwarding rules and sessions in place.
- Delaying the call to the bank: recall chances fall quickly with time, so contact them the same day.

### Key terms
- **BEC**: business email compromise, fraud carried out by impersonating or taking over a business email account.
- **Invoice fraud**: a fake or altered invoice, or fake bank details, used to redirect a payment.
- **Look-alike domain**: a domain that resembles a real one by a small change in spelling.
- **Call-back verification**: confirming a request through a contact detail you already trusted.

## Lesson 7: Adversary-in-the-middle phishing kits and phishing-resistant MFA

Multi-factor authentication (MFA) stops most password theft, but some phishing kits are built to get around it. An adversary-in-the-middle (AiTM) kit sits between the victim and the real sign-in page. The victim types their password and approves their MFA prompt on the real service, and the kit captures the resulting session cookie or token. The attacker then uses that token without needing the password again.

In the diagram, the victim signs in through a look-alike proxy, the proxy keeps the session token, and the attacker replays it from another address, so the sign-in log shows one session from two places.

{{visual:aitm-token-replay}}

### Key ideas
- **How it works:** the victim opens a link to the attacker's server, which acts as a reverse proxy to the real sign-in page. Everything looks genuine because it is relayed live. The proxy keeps the **session token** the service issues after sign-in.
- **What MFA is weak here:** codes sent by SMS, one-time codes from an app, and push approvals can all be typed or approved on the fake page. Number-matching push helps but does not stop a relayed sign-in.
- **What resists it:** **phishing-resistant MFA** such as FIDO2 security keys and passkeys, and certificate-based authentication. These tie the sign-in to the real website's domain, so a look-alike domain gets nothing usable.
- **Layers around it:** conditional access that requires a compliant device, short token lifetimes, and sign-in risk detection reduce what a stolen token can do.
- **Detection signals:** a sign-in from a new location or device straight after a user clicked a link, a token used from a different IP address than the sign-in, new MFA methods added, and new mailbox rules.

### In practice
If a user reports they entered their credentials and approved MFA on a page that looked odd, treat the account as compromised even though MFA was used:

```text
1. Revoke all sessions and refresh tokens for the account.
2. Reset the password.
3. Review the sign-in log for the user's IP address, device and time of use.
4. Check registered MFA methods and remove any the user did not add.
5. Check mailbox rules, forwarding, and OAuth app consents.
6. Block the phishing domain and search other mailboxes for the same link.
```

For administrators and finance staff, plan a move to hardware security keys or passkeys first, since these accounts are the most valuable targets. Keep a documented break-glass account in case the keys are lost. User training still matters: the habit of checking the address bar and using a bookmarked sign-in page helps with every kind of phishing.

### Common mistakes
- Saying "we have MFA, so phishing is solved".
- Resetting only the password and leaving a stolen session token valid.
- Assuming an approved push means the user signed in to the real site.
- Rolling out security keys without a recovery plan for lost keys.
- Not checking for newly registered MFA methods after an incident.

### Key terms
- **AiTM**: adversary-in-the-middle, a phishing method that relays a live sign-in to capture the session token.
- **Session token**: proof of sign-in that a service issues, which can be reused until it expires or is revoked.
- **FIDO2 / passkey**: a standard for sign-in with a cryptographic key bound to the genuine website's domain.
- **Phishing-resistant MFA**: MFA that cannot be relayed from a fake site.
