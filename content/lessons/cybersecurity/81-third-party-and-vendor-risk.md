# Module 81: Third-Party and Vendor Risk

Almost every organisation relies on suppliers: a payroll provider, a cloud platform, a managed IT firm, a software library. Each one holds some of your data or has some access to your systems, so each one extends your attack surface. This module covers why vendors matter to security, how to assess them with questionnaires and evidence, which contract clauses protect you, how to limit what a vendor can reach, and how to monitor and end the relationship safely. It builds on risk assessment (module 78), compliance (module 79), privileged access (module 57) and the supply chain (module 54). Examples follow an invented group of clinics, Larkspur Health, with 250 staff and one security analyst, Jamal Okafor. The vendors and figures are made up.

## Lesson 1: Why vendors are part of your attack surface

Larkspur Health runs a tidy network. Its laptops are patched, its staff use multi-factor authentication (MFA), and its firewall is well configured. Yet on a Tuesday morning the payroll provider emails to say that an attacker has been inside its systems for three weeks, and that Larkspur's staff names, addresses and bank details were among the data they could reach. Nothing Larkspur did was wrong, and its own controls never had a chance to stop it. Vendor risk management exists to see this exposure in advance and reduce it. This lesson explains how suppliers create risk, why you stay responsible for it, and how to decide which suppliers deserve the most attention.

### What counts as a third party

A **third party** is any outside organisation you depend on. The list is longer than most people expect: software-as-a-service (SaaS) providers such as payroll, email and customer systems; cloud hosts; payment processors; **managed service providers (MSPs)**, which are companies that run part of your IT for you, often with wide access; consultants and contractors; the company that cleans the office; and the open-source and commercial software your own systems are built on. Larkspur has about sixty such relationships, even though only a handful were chosen by the security team.

Seeing the whole list matters because the weakest supplier sets the level of risk for what it touches, not the strongest one.

### Three ways a vendor creates risk

Every vendor risk falls into one of three kinds, and asking which kind applies is the quickest way to judge how serious a supplier is.

The first is that the vendor **holds your data**. If the payroll provider is breached, your employees' bank details are exposed, whatever your own defences look like. The second is that the vendor **has access to your systems**. An IT support firm with a remote tool on your servers, or a login to your admin console, gives an attacker who steals that firm's credentials a way straight in. The third is that you **depend on the service**: if the appointment-booking vendor is down for a week, your clinics cannot take bookings, even if nobody has attacked anyone.

A single vendor can do all three. A managed IT provider holds your configuration data, logs in to your servers and keeps your helpdesk running.

### Why attackers choose suppliers

Attackers like suppliers because one break-in can reach many customers. Two public incidents show the pattern. In 2013, attackers reached the systems of a large US retailer, Target, using credentials stolen from one of its heating and air-conditioning contractors. In 2020, attackers inserted malicious code into the software updates of SolarWinds' Orion network-monitoring product, and customers received the compromised software through a routine update. You do not need the technical detail of either to see the pattern: trust in a supplier is trust you inherit, and attackers will go through the supplier if your own front door is hard to open.

**Supply chain risk** is the wider name for this: the risk that comes from the products and services you depend on, including software dependencies (module 54), hardware and service providers. **Third-party risk management (TPRM)** is the process of finding, assessing and controlling it. NIST SP 800-161 Revision 1, on cybersecurity supply chain risk management, and ISO/IEC 27036 on supplier relationships are the reference frameworks, but neither is needed to start.

### You stay accountable

Outsourcing a task does not outsource the responsibility. Data protection laws make this explicit. Under the EU General Data Protection Regulation (GDPR), the organisation that decides why and how personal data is used is the **controller**, and a supplier that handles the data on its behalf is a **processor**. Article 28 requires a contract between them and the controller remains responsible for choosing processors that give sufficient guarantees. If the payroll provider loses Larkspur's employee data, Larkspur still has to deal with the regulator and its own staff. Other laws and contracts apply similar logic. Your customers hold you to account, not the vendor's other customers.

### Deciding who needs the most attention

You cannot assess sixty vendors in depth. Group them into **tiers** by three questions:

| Question | Low | High |
| --- | --- | --- |
| What data do they hold? | Public information | Patient or payment records |
| What can they reach? | Nothing in our systems | Administrator access |
| What if they were down for a week? | We carry on | A clinic cannot operate |

A vendor that scores high on any row goes into the top tier, for example "critical". A cleaning firm that has no data and no access is "low", and a short check is enough. A proportionate approach spends the effort where the risk is, instead of sending the same hundred-question spreadsheet to everyone. Revisit the tiers whenever a vendor's role changes: the cleaning firm becomes critical the day it is given a key card for the records room.

### Keeping an inventory

You cannot assess what you do not know about, so keep a **vendor inventory**. For each vendor, record what the service is, what data and access they have, who in the organisation owns the relationship, their tier, and when the contract ends. The biggest gap is usually **shadow IT**, where a team signs up for a tool with a company card and never tells security. Ask finance for a list of recurring payments to software companies and check it against the inventory, and look at which apps staff have connected to your email and directory (module 62); both turn up surprises.

### In practice

Jamal builds the first list of Larkspur's vendors in a spreadsheet and asks three questions about each: What data do they hold? What can they reach? What happens to us if they are down for a week? The answers place the payroll provider, the managed IT provider and the booking system in the critical tier and the cleaning firm in the low tier. From the payments list he finds a note-taking app that the finance team has been using for patient billing queries, which was in nobody's inventory. He adds it, assigns it an owner and moves it up the assessment queue.

### Common mistakes
- Assuming a big, well-known vendor is automatically secure.
- Keeping no list of vendors, so nobody knows who has access.
- Assessing every vendor the same way, which wastes time on low-risk ones and gives too little to the critical ones.
- Forgetting vendors that need no contract, such as free tools staff sign up for.

### Key ideas
- A third party is any outside organisation you depend on, including software and services you build on.
- Vendors create risk in three ways: they hold your data, they have access to your systems, and you depend on their service.
- Attackers target suppliers because one compromise can reach many customers; trust in a supplier is trust you inherit.
- You remain accountable for data a processor handles for you.
- Tier vendors by data, access and criticality, and spend the effort on the top tier.
- Keep a vendor inventory and look for shadow IT.

### Key terms
- **Third-party risk management (TPRM)**: the process of identifying, assessing and controlling risk from suppliers.
- **Supply chain risk**: risk that arises from the products and services you depend on.
- **Managed service provider (MSP)**: a company that runs part of your IT for you, often with broad access.
- **Controller and processor**: under the GDPR, the organisation that decides how personal data is used, and the supplier that handles it on the controller's behalf.
- **Vendor inventory**: the list of suppliers, with what they hold and reach.
- **Shadow IT**: services used without security or IT approval.

## Lesson 2: Security questionnaires and evidence

Larkspur wants to replace its appointment-booking system with a SaaS product called BookRight (an invented vendor). The sales team says it is "fully secure and bank-grade". Jamal cannot test BookRight's systems himself, and he should not take a sales claim at face value. What he can do is ask structured questions and ask for independent proof. This lesson explains how to build a questionnaire, which pieces of evidence are worth having, how to read them, and how to reach a decision you can defend.

### What a questionnaire is for

A **security questionnaire** is a structured list of questions about a vendor's controls. It does three jobs: it makes the vendor think about security in terms you care about, it gives you written statements to hold them to, and it gives you comparable answers across vendors so you can spot the weak one.

Standard formats exist so that vendors do not have to fill in a different form for each customer. The **SIG** (Standardized Information Gathering) questionnaire is published by Shared Assessments. The **CAIQ** (Consensus Assessments Initiative Questionnaire) comes from the Cloud Security Alliance and covers cloud services. Many organisations also write their own shorter lists. Vendors often already hold completed standard questionnaires and will send them, which saves time. Match the length to the tier from lesson 1: a short list for low-risk vendors, a longer one for critical vendors.

### What to ask about

A good questionnaire covers the controls that matter for the data and access involved:

- Governance: security policies, a named security owner, staff screening and training.
- Access control: MFA for staff and for your users, how privileged access is managed (module 57).
- Encryption of data in transit and at rest, and who holds the keys (module 60).
- Logging and monitoring, and how long logs are kept.
- Vulnerability and patch management, and how quickly serious flaws are fixed.
- Incident response and how soon they would tell you about a breach.
- Backups and recovery, including how often restores are tested (modules 65 and 75).
- Subcontractors: which other companies handle your data on their behalf.
- Data location, how you can get your data back and how it is deleted at the end.

Ask for specifics rather than yes or no. "Is data encrypted?" gets a "yes". "Which encryption is used for data at rest, and who manages the keys?" gets an answer you can judge. Choose the topics by what the vendor will touch: a booking system needs close questions on access control and availability, while a vendor that only prints letters needs few beyond data handling and deletion. A questionnaire that is long but unfocused is less useful than a short one aimed at the real risk, because vendors answer long forms carelessly and your reviewers stop reading them.

### Evidence turns claims into facts

An answer is only a claim until something independent supports it. The most useful pieces of evidence are:

**A SOC 2 report.** SOC 2 is a report by an independent auditor on a service organisation's controls against criteria for security and other areas. A **Type I** report describes whether controls were designed suitably at one date. A **Type II** report covers whether they operated effectively over a period, commonly six to twelve months, so it is stronger evidence. Read the auditor's opinion, the stated scope, the period and any **exceptions**, which are controls that did not work as described.

**An ISO/IEC 27001 certificate.** This shows that an independent body audited the vendor's information security management system. The certificate states its scope, and a certificate can cover one office or one product and say nothing about the one you will use. Ask for the scope statement and the Statement of Applicability, which lists which controls the vendor chose to apply.

**A penetration test summary** from an independent firm, with findings fixed or being tracked, plus policies, a data-flow description and evidence of a recent continuity test.

### Reading the evidence

Filing a report is not the same as reading it. Four checks take ten minutes and catch most problems. Is the product you will use actually in scope? Is the report recent, usually within the last twelve months? Does the auditor give an unqualified opinion, and are there exceptions? And what do the **complementary user entity controls** say? These are controls the report assumes you run yourself, such as removing your own leavers' accounts quickly or enabling MFA for your administrators. If you do not do them, the vendor's controls do not protect you the way the report implies.

For BookRight, Jamal opens the SOC 2 Type II report and finds two things. The scope covers the booking application but not the SMS reminder service that BookRight also uses. And one exception shows that, for two weeks, former employees' accounts were not removed promptly. Neither is a reason to reject; both are reasons to ask a question.

### Deciding and recording

Score the answers against your requirements, list the gaps, and choose one of three outcomes: **approve**, **approve with conditions** ("enable MFA for all our administrators before launch", "close the finding on account removal within 90 days") or **reject**. Write down the decision, who made it and why. If you accept a risk the vendor cannot fix, a named business owner signs the acceptance (module 78), because it is their risk to take.

Be proportionate and honest about limits. Do not ask for material a reasonable vendor will never share, such as internal network diagrams; ask for an alternative that proves the same thing. Remember that a questionnaire is a **snapshot**. Repeat it when the contract renews, when the service changes, and after an incident at the vendor.

### In practice

For a payroll vendor holding names, addresses, bank details and national identifiers, a short, useful list is:

1. Do you hold a current SOC 2 Type II report or ISO/IEC 27001 certificate that covers the payroll service? Please send it.
2. Is MFA enforced for all your staff, and can we require it for our users?
3. How is our data encrypted in transit and at rest, and who holds the keys?
4. Where is our data stored, and who are your subprocessors?
5. How quickly will you tell us about a security incident affecting our data?
6. How do we export our data, and how do you delete it afterwards?

Jamal sends BookRight a similar list, adds two questions about the SMS service, and sets a condition on the account-removal exception.

### Common mistakes
- Accepting "yes" answers without evidence.
- Filing a SOC 2 report without checking that the right service and period are in scope.
- Sending a 400-question spreadsheet to a small vendor of a low-risk tool.
- Treating a certificate as a guarantee. It shows a process was audited, not that nothing can go wrong.
- Never following up on conditions set at approval.

### Key ideas
- A questionnaire gives structured, comparable written answers; standard formats include SIG and CAIQ.
- Ask for specifics, and match the length to the vendor's tier.
- Evidence includes SOC 2 reports (Type II covers a period and is stronger than Type I), ISO/IEC 27001 certificates, penetration test summaries and policies.
- Read the scope, the period, the opinion, the exceptions and the user controls.
- Decide to approve, approve with conditions or reject, and record the reasons.
- An assessment is a snapshot; repeat it when things change.

### Key terms
- **Security questionnaire**: a list of questions about a vendor's security controls.
- **SOC 2 Type II**: an independent report on the operation of controls over a period of time.
- **ISO/IEC 27001**: the international standard for an information security management system.
- **Statement of Applicability**: the document listing which controls an ISO/IEC 27001 scope applies.
- **Subprocessor**: a supplier your vendor uses to process your data.
- **Complementary user entity controls**: controls a report expects the customer to operate.
- **Exception**: a control in an audit report that did not operate as described.

## Lesson 3: Contract clauses that matter

Jamal approves BookRight with conditions. Those conditions mean nothing unless they are written into the contract, because once the signature is on the page, the contract is what both sides can be held to. Security staff do not draft contracts, and final wording is for lawyers. But legal and procurement can only ask for what they are told to ask for, so you must know which clauses matter and what each one does. This lesson walks through the important ones. Laws differ by country and sector, so ask your own counsel to confirm what applies to you.

### Why the contract matters

Think of the contract as the place where good intentions become obligations. A vendor that says "we would tell you about a breach quickly" has promised nothing. A clause that says "within 48 hours of becoming aware" can be enforced, and it tells the vendor's staff what to do when it happens. The contract is also where you find out, before signing, whether the vendor will accept your requirements at all. A refusal here is information about how they will behave later.

### Data protection terms

If a vendor handles personal data for you, laws such as the GDPR require a written contract. In the GDPR this is Article 28: it says the processing must be governed by a contract that binds the processor and sets out the subject, duration, nature and purpose of the processing, the type of data and the obligations of both sides. In practice this is a **data processing agreement (DPA)**, and most vendors have a standard one. Check that it says the vendor acts only on your instructions, that its staff are bound by confidentiality, that it applies appropriate security measures, that it uses subprocessors only under set conditions, that it helps you answer requests from the people whose data it is, and that it deletes or returns the data at the end.

### Security requirements

State the minimum controls in a security schedule attached to the contract: MFA, encryption, patching timelines, logging, background checks for staff with access. Where you can, point to a recognised standard such as ISO/IEC 27001 rather than describing every control from scratch. Avoid empty wording such as "industry-standard security", which nobody can check. "Critical vulnerabilities in internet-facing systems fixed within 14 days" can be tested, and a vendor that agrees to it has accepted something an auditor or a later incident review can check. The fourteen days here is an example; choose a figure that matches your own patching policy, so you do not ask suppliers for more than you do yourself.

### Breach notification

This clause needs particular care. Require the vendor to tell you about a security incident affecting your data within a stated time, and say what information they must include. Your own deadlines may be short. Under GDPR Article 33, a controller must notify the supervisory authority without undue delay and, where feasible, within 72 hours of becoming aware of a personal data breach, and Article 33(2) requires a processor to notify the controller without undue delay after becoming aware. If the vendor's clock is as long as yours, you are late before you start. Ask for a shorter period, such as 24 to 48 hours from discovery, and for a named contact who is reachable at any hour.

### Audit, evidence and subcontractors

Reserve the right to receive fresh evidence each year, such as a new SOC 2 report. For critical vendors, include the right to audit, or to have an auditor you appoint do so, with reasonable notice. The GDPR processor contract expects the vendor to make the information needed to show compliance available and to allow audits. Require notice of new subprocessors, a right to object, and that the same obligations are passed down to them, since your data is only as safe as the weakest company in that chain.

### Data location, cooperation and recovery

State where your data may be stored, because some laws restrict transfers between countries. Require the vendor to help in an investigation by giving access to logs, forensic support and timelines (module 69). Add service level agreements (SLAs) for availability and, for critical services, recovery time and recovery point commitments that match your own continuity plans (module 75), otherwise your plan promises more than the supplier can deliver. If Larkspur's plan says the booking system must be back within four hours but BookRight's contract promises recovery within two days, one of the two documents is wrong, and it is far better to discover that during the negotiation than during an outage.

### Liability, insurance and exit

Liability caps and insurance requirements are legal and commercial matters. Raise concerns with legal and the business and let them decide. Make sure the contract also covers the exit: help with moving to another supplier, return of data in a usable format, secure deletion with written confirmation, and removal of the vendor's access when the contract ends. These clauses cost nothing at signing and are very hard to add later (lesson 5). A vendor that has already got your business has little reason to agree to a deletion certificate, a transition period or help with migration, so ask while you still have the leverage of a purchase that has not been signed yet.

### A clause is a remedy, not a defence

A contract can give you a right to compensation or to leave. It cannot stop an attacker. A vendor that has promised MFA and still has no MFA has broken the contract, and your patient data has still been exposed. That is why the next lesson is about technical limits on what a vendor can do, regardless of what the contract says. In practice you use both: the contract sets expectations and gives you recourse, and the technical controls make sure that one failure on the vendor's side does not become a complete failure on yours. Whenever you read a clause, ask what you would do in the first hour if the vendor ignored it.

### In practice

Jamal writes a one-page "security requirements for vendors" that procurement can attach to any contract, with a column saying which items apply to all vendors and which only to critical ones:

```text
Requirement                              All vendors   Critical vendors
Breach notice to us within 48 hours      Yes           24 hours
MFA for staff with access to our data    Yes           Yes
Annual SOC 2 / ISO 27001 evidence        No            Yes
Notice of new subprocessors              Yes           Yes, with right to object
Data return and certified deletion       Yes           Yes
Right to audit                           No            Yes
```

He then asks legal to check which clauses apply in Larkspur's country and, because it handles health data, to confirm any extra rules for that sector.

### Common mistakes
- Signing before security has seen the contract.
- Vague wording such as "industry-standard security" with no measurable requirement.
- Breach notification clauses with no deadline.
- No clear exit plan, so data is stuck or never deleted.
- Treating the contract as the control. A clause is a remedy, not a defence: you still need technical limits.

### Key ideas
- The contract turns security expectations into enforceable obligations.
- A data processing agreement is required where a vendor processes personal data for you; GDPR Article 28 lists what it must contain.
- Write measurable security requirements, not slogans.
- The vendor's breach notice period must be shorter than your own legal deadline.
- Reserve rights to evidence and audit, control subprocessors, and state where data is held.
- Cover cooperation in investigations, availability and recovery commitments, and the exit.

### Key terms
- **Data processing agreement (DPA)**: a contract setting how a vendor handles personal data on your behalf.
- **Service level agreement (SLA)**: a contract section promising a measured level of service.
- **Right to audit**: your contractual ability to verify the vendor's controls.
- **Breach notification clause**: the vendor's obligation and deadline to tell you about incidents.
- **Subprocessor**: a supplier your vendor uses to process your data.
- **Security schedule**: an attachment to the contract listing minimum security controls.

## Lesson 4: Limiting vendor access

Larkspur's managed IT provider, which we will call NorthBridge IT, looks after the clinics' servers and helpdesk. Today it logs in through a single account called `vendor-admin`, whose password is known to six NorthBridge engineers, over a VPN that is always switched on and reaches the entire network. If an attacker steals that password from any one of the six, they are inside Larkspur's network with administrator rights, and the logs will say only that `vendor-admin` did it. This lesson shows how to design vendor access so that a supplier's compromise does not automatically become yours.

### Start with least privilege

The principle is the same one that applies to your own staff (module 57): give the vendor the access they need for the work they do, for as long as they need it, and nothing more. A supplier that only maintains the booking server does not need to reach the finance file share. The question to ask for every vendor connection is "what is the smallest thing that still lets them do the job?" and then to build exactly that.

### One person, one account

Replace the shared account with **named, individual accounts**, one per vendor engineer. Ideally these are federated through your identity provider, meaning the vendor's people sign in through a link to your directory rather than with separate passwords you cannot see, so that you can disable one person, or the whole vendor, in one place. Individual accounts give you two things at once: when something goes wrong, you know who did it, and when an engineer leaves NorthBridge, only that engineer's access has to end.

Require **MFA on every vendor login**. Stolen vendor passwords are a regular route into customers' networks, and MFA is the cheapest control that makes a stolen password insufficient on its own.

### Time-limited, approved and brokered access

Standing access means the door is open even when nobody needs it. Where you can, make access **just-in-time**: an engineer requests elevated rights for a specific task, someone at Larkspur approves, and the rights expire after a short window. A privileged access management (PAM) tool can do this and can also record the session. For occasional support, the simplest version works too: keep the vendor's account disabled and enable it only for the agreed support window.

Do not give the vendor a permanent VPN into the whole network. Instead **broker** their access through a **jump host**, a hardened system that engineers connect to first and from which they reach only the specific servers they are responsible for (module 23). The jump host logs each session and, if you wish, records it. A remote-support tool that asks a Larkspur employee to approve each connection does the same job for helpdesk work.

### Segment the network

Even with brokered access, assume a vendor's connection could be misused, and limit what it can touch. Place vendor-managed systems and vendor connections in their own **network zone**, with firewall rules that allow only the traffic the service needs (module 22). If NorthBridge manages the booking server, the rule allows its jump host to reach that server's management port and nothing else. A compromise then spreads no further than the zone. Where a vendor needs to connect to several systems, create separate rules for each instead of opening a whole range, and write down the reason for every rule, so that a reviewer a year later knows what it is for and can remove it when the work ends.

### Protect the data and the secrets

Share the minimum data required for the service. Where the vendor does not need real patient names, give them masked or pseudonymised data, which replaces identifying fields with codes. Do not email data as attachments; use the vendor's secure transfer or a shared location with access controls.

Vendors also accumulate **non-human credentials**: API keys, service accounts and tokens that systems use to talk to each other. Keep a list of which ones each vendor holds, store them in a vault instead of in documents and email (module 54), give each the narrowest permissions it needs, and rotate them on a schedule and whenever the vendor's staff change.

### SaaS and OAuth grants

When Larkspur connects a SaaS tool to its email or directory, a screen asks it to approve permissions. This is **OAuth**, a standard way of letting one application act on your behalf without handing over your password. The permissions requested are called **scopes**. A scope that says "read and write all mail" lets the vendor's application, and anyone who compromises it, read every message. Grant the narrowest scope that works, restrict who in the organisation may approve new apps, and review the list of connected apps on a schedule (module 62), removing any nobody uses.

### Watch what the vendor does

Controls without logs only help you prevent; you also need to see. Send vendor logins and administrator actions to your SIEM (module 34) and write alerts for patterns that do not fit: a login outside agreed hours, from a new country, or to a system outside the vendor's scope. For a managed provider, review a sample of recorded sessions each quarter. It also helps to ask the vendor to meet some hygiene basics: managed and patched devices for staff who touch your data, and removal of access for staff who leave the vendor, with notice to you.

### In practice

Jamal replaces NorthBridge's access in four steps:

1. Create named accounts for the four NorthBridge engineers who actually work on Larkspur, in an admin group that is not Domain Admin, with MFA required.
2. Disable the shared `vendor-admin` account after a one-week overlap, once everyone confirms their own login works.
3. Replace the always-on VPN with a jump host that can reach only the servers in the managed zone, with session recording on.
4. Add a SIEM alert for any NorthBridge login between 20:00 and 06:00, since the agreed support hours are 08:00 to 18:00.

Within a month the alert fires once, on a Sunday night. It turns out to be a legitimate emergency change, but now Jamal knows it happened, who did it and on which server.

### Common mistakes
- A single shared "vendor" account that nobody can attribute.
- Permanent, always-on VPN access with no source restrictions.
- Forgetting service accounts and API keys that keep working after the project ends.
- Granting SaaS apps "full access" during setup and never reducing it.
- Not logging vendor activity, so an incident cannot be investigated.

### Key ideas
- Apply least privilege to vendors: specific systems, specific data, only as long as needed.
- Use named accounts, federated where possible, and require MFA on every vendor login.
- Make elevated access time-limited and approved, and route it through a jump host instead of a standing VPN.
- Put vendor connections in their own network zone with narrow firewall rules.
- Share minimum data, keep vendor secrets in a vault and rotate them.
- Grant SaaS apps the narrowest OAuth scopes and review them; send vendor activity to the SIEM.

### Key terms
- **Least privilege**: giving only the access needed for the task.
- **Federation**: letting people sign in to your systems with an identity managed in another directory.
- **Just-in-time access**: granting elevated access only for a short, approved window.
- **Jump host**: a hardened system through which remote administration is routed and logged.
- **Network segmentation**: splitting a network into zones with controlled traffic between them.
- **OAuth scope**: the set of permissions a connected app is allowed.
- **Pseudonymisation**: replacing identifying details with codes so data is harder to link to a person.

## Lesson 5: Monitoring and offboarding vendors

Two years after signing, Larkspur reads in the news that BookRight has been bought by a larger company, and that its hosting is moving to a different country. Nobody at Larkspur was told. Meanwhile an old contract with a scanning-software firm ended last spring, and the finance team stopped paying the invoices, but Jamal finds, by accident, that the firm's account in the document system still works. A vendor relationship does not end at signature, and it does not end when the invoices stop. Risk changes while the contract runs, and it has to be closed cleanly at the end. This lesson covers both: keeping watch during the relationship, and the checklist for leaving it.

### Why the assessment must continue

Lesson 2 gave you a snapshot. A vendor's security can change after you take the photo: a new product, a new subprocessor, staff cuts, an acquisition, or a breach. So treat vendor risk as ongoing work, with a **review cycle** tied to the tier. Critical vendors get a full review at least once a year, important ones every two years, and low-risk vendors a light check at renewal. Reviews are also triggered by events: a change of ownership, a new service you start using, a security incident at the vendor, or an audit report with a qualified opinion.

At each review, ask for fresh evidence (the new SOC 2 report, the current certificate), check that conditions set at approval were met, and compare the vendor's actual performance with its SLA. Keep notes, because they feed the renewal negotiation.

### Watching between reviews

Between reviews, do some light monitoring. Subscribe to the vendor's status page and security advisory feed. When the vendor's products run inside your environment, track vulnerabilities in them the way you track your own (module 47). Public news and breach reports tell you about problems the vendor has not yet told you about. **Security rating services** give an outside-in score based on what they can observe from the internet, such as exposed services and certificate problems. Treat their scores as a reason to ask questions, not as a verdict, because they see only part of the picture and sometimes get it wrong.

### Plan for the day the vendor is breached

Include vendors in your incident response plan (modules 66 and 67). Write down, for each critical vendor, who to call, how they will contact you, and what you will do on hearing that they have been breached. A sensible first set of actions is: rotate any keys, passwords and tokens the vendor holds, review the vendor's access logs in your systems for the period in question, restrict or suspend their access while you investigate, and decide on your own notifications to regulators and affected people. Practise this in a tabletop exercise (module 77), because the first time you do it should not be the real one.

Also plan for failure of the service itself. For a critical vendor, decide what you will do if it is unavailable for days: a second supplier, a manual workaround, or a recent export of your data (module 75). Larkspur's clinics can fall back to paper appointment sheets for a day; they cannot do it for a week, and that tells Jamal how much faster than a week BookRight must recover. Write that figure into the contract's recovery commitments and into the continuity plan, so both say the same thing and everyone knows when the fallback starts.

### Offboarding: closing the relationship cleanly

When a contract ends, or a vendor is replaced, the work is to remove everything the relationship created. It is easy to stop paying and forget to stop trusting. Work through a checklist:

1. **Accounts**: disable or delete every vendor account, federation link and single sign-on application registration.
2. **Credentials and tokens**: revoke API keys, tokens and certificates, remote-tool and VPN access, and OAuth consents. Rotate every shared secret the vendor ever knew, because they may still have a copy.
3. **Network**: remove firewall rules, allow lists, and any site-to-site connections.
4. **Data**: export your data in a usable form first. Then require the vendor to delete it securely, including copies in backups within an agreed period, and to confirm in writing. This confirmation is called an **attestation of deletion**.
5. **Equipment**: recover hardware, badges and security tokens.
6. **Records**: update the vendor inventory, close the related risk register entries and write down lessons for the next contract.

Individual people leave too. When an engineer leaves the vendor, or finishes a project, their access to your systems should end the same day, which is why the contract should require the vendor to tell you. Do the same inside your own organisation: when the employee who owned the relationship leaves, name a new owner, since an orphaned vendor is the one most likely to keep stale access and unread invoices for years. A quick quarterly check of vendor accounts against the inventory catches both.

### Retention and verification

Some records must be kept for legal or regulatory reasons, such as financial or health records. Agree with legal which data must be retained, for how long and where, before demanding deletion, so you do not destroy something you are required to keep. After the contract ends, wait a few weeks and then check: search your directory, firewall rules and secrets vault for anything still carrying the vendor's name. Larkspur's forgotten scanning-software account was found this way, not because anyone planned it. Make it deliberate: put the check in the offboarding checklist, with a date thirty days after the contract ends and a named person responsible, and keep the result with the vendor's record so that an auditor can see that the relationship was closed properly and not just left to lapse.

### In practice

Jamal adds two columns to the vendor inventory: **next review date** and **exit steps**. When BookRight announces the acquisition, he uses the "change of ownership" trigger, sends the questionnaire again, asks where data will be hosted and who the new subprocessors are, and checks the contract for the right to leave. Later, when Larkspur ends the old scanning contract, he runs the offboarding checklist, finds the live account and an API key, revokes both, and logs the vendor's deletion confirmation, which arrives three weeks after the request.

### Common mistakes
- Assessing once, at purchase, and never again.
- Switching off the invoice but leaving accounts, tokens and firewall rules active.
- Accepting "we deleted your data" with no written confirmation.
- Having no plan for what to do if the vendor is breached.
- Failing to rotate secrets the vendor knew.

### Key ideas
- A vendor assessment is a snapshot; review critical vendors yearly and whenever something significant changes.
- Between reviews, follow the vendor's advisories and the news, and treat security ratings as prompts for questions.
- Include vendors in incident response plans and know your fallback if a critical service fails.
- Offboarding means removing accounts, credentials, network paths and data, and rotating shared secrets.
- Ask for written confirmation of deletion, and agree what must be kept for legal reasons first.
- Verify after the contract ends that nothing was missed.

### Key terms
- **Review cycle**: the schedule on which a vendor is reassessed, set by its tier.
- **Security rating service**: a service that scores an organisation from outside observation of its internet-facing systems.
- **Offboarding**: removing a vendor's access and recovering your data at the end.
- **Attestation of deletion**: written confirmation that data has been destroyed.
- **Exit plan**: the steps and fallback for leaving a vendor.
- **Retention**: keeping records for as long as law or policy requires.
