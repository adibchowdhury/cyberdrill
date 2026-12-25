# Module 79: Compliance and Regulations

Sooner or later a customer, a regulator or an auditor asks, "Can you prove you protect this data?" Compliance is the work of answering that question with evidence. This module covers why compliance exists, the privacy law GDPR, the industry standards PCI DSS and HIPAA, the SOC 2 report customers ask for, how to collect audit evidence, and how to map one set of controls to many frameworks. It is general education, not legal advice: for a real decision, ask your legal or compliance team. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24).

## Lesson 1: Why compliance exists and what it is not

Imagine you join Harbourview Payments, an invented company that runs an online booking site for ferry tickets. In your first month three things land on your desk: a large customer wants proof that the company protects its data, the bank asks about card payments, and a lawyer asks where customers' personal details are stored. All three are compliance questions. By the end of this lesson you should be able to explain where requirements come from, what the words control, policy, evidence and scope mean, and why passing an audit is not the same as being secure.

### Where requirements come from

Compliance means meeting requirements set by someone else and being able to show that you do. The people affected cannot inspect your controls themselves. A traveller who buys a ticket cannot check how the company stores card numbers, so laws, industry rules and contracts exist to make the company prove it to someone who can.

Requirements come from three kinds of source. **Laws and regulations** are binding on everyone they cover, such as the GDPR for personal data in Europe and HIPAA for health information in the United States. **Industry standards enforced by contract** are not laws but are still compulsory in practice. PCI DSS, the standard for card payments, is set by the card brands and applied through the bank that processes your payments, which can add fees or withdraw the service if you do not comply. **Voluntary frameworks and attestations** are things customers ask for, such as a SOC 2 report or an ISO/IEC 27001 certificate. You are not legally forced to have one, but a large customer may not sign without it.

### Controls, policies and evidence

Three words recur in every audit and are easy to confuse. A **control** is a safeguard that reduces risk, such as requiring multi-factor authentication for administrators. A **policy** is a written statement of what must happen, such as "all administrator sign-ins use multi-factor authentication". **Evidence** is the proof that it did happen, such as an export of the identity provider's settings with a date on it.

An auditor needs all three, and each one fails alone. A policy with no control is a promise nobody keeps. A control with no policy is something that happens by luck and may stop when the person who set it up leaves. A control with no evidence cannot be shown, so for audit purposes it might as well not exist.

### Scope and who audits

**Scope** is the part of the organisation a requirement covers: which systems, people, locations and processes. Narrowing scope is one of the most useful things a security team can do. If Harbourview sends card numbers straight to its payment provider and never lets them touch its own servers, far fewer systems fall under PCI DSS, and the work, cost and risk fall with them.

Audits come in three kinds. An **internal audit** is done by your own team to check yourselves. A **second-party audit** is done by a customer who wants to see your controls. A **third-party audit** is done by an independent assessor whose opinion others will trust. **Governance, risk and compliance (GRC)** is the field that coordinates all of this, and many companies have people with that title, or a small team that does it alongside security.

### Compliance is not security

A framework sets a minimum baseline measured at a point in time. An organisation can pass an audit and still be breached, because the audit looked at what was in scope, on the day, using the sample the auditor chose. The reverse also happens: a well-defended organisation can fail because it kept no records, and from the auditor's side an undocumented control cannot be told apart from a missing one.

Treat compliance as a floor and a source of discipline, not as the goal. The goal is to protect the data, and the framework is how you show you are doing it.

A practical way to keep the two apart is to ask two separate questions of any control. First, would this stop or limit a real attack? Second, could I show an auditor that it ran? A control can score well on the first and fail the second, as when a team reviews access carefully but keeps no record. It can also score well on the second and fail the first, as when a team ticks off a review of a list that nobody checks. Good programmes aim for both, and when the two pull apart, the security answer should usually win and the paperwork should be fixed to match it.

### In practice

Start by asking which requirements apply. Where do your customers live? What data do you hold? Do you take card payments? What do your contracts say? Write the answers as a short table with four columns: requirement, why it applies, owner and next audit date. For Harbourview it might read: GDPR, because customers are in Europe, owned by the data protection lead; PCI DSS, because it takes cards, owned by the finance and IT leads.

Then make the audit a by-product of daily work. If tickets, access reviews and backup tests are recorded as they happen, producing evidence is a search. If they are not, it becomes a scramble to rebuild the past from memory a week before the auditor arrives.

### Common mistakes

- Believing "we are compliant" means "we are secure", and stopping improving.
- Preparing only in the weeks before an audit, so evidence is rebuilt from memory.
- Applying a framework to the whole company when only a small part is in scope.

### Key ideas

- Requirements come from laws, contract-enforced industry standards and voluntary frameworks that customers ask for.
- A control is the safeguard, a policy says what must happen and evidence shows it did. An auditor needs all three.
- Scope is the part of the organisation a requirement covers, and narrowing it reduces cost and risk.
- Audits can be internal, second-party or third-party, and GRC coordinates them.
- Compliance is a baseline at a point in time and does not by itself mean security.

### Key terms

- **Compliance**: meeting external requirements and being able to prove it.
- **Control**: a safeguard that reduces risk.
- **Scope**: the systems, people and processes an audit covers.
- **GRC**: governance, risk and compliance.

## Lesson 2: Privacy law and GDPR basics

Harbourview's lawyer asks a simple question: "If a customer asks what you know about them, can you tell them?" The honest answer depends on whether anyone has mapped where customer data lives. That is the heart of privacy law, and the best-known example is the **General Data Protection Regulation (GDPR)**. This lesson teaches you what personal data is, who is responsible for it, what principles the law sets, what rights people have, and what the breach reporting rule means for a security team.

### What the GDPR covers

The GDPR is Regulation (EU) 2016/679 and has applied since 25 May 2018. It protects the personal data of people in the European Union. The United Kingdom has its own version, the UK GDPR, together with the Data Protection Act 2018. The law can reach organisations outside Europe too: if you offer goods or services to people in the EU, or monitor their behaviour, it can apply to you wherever you are based.

**Personal data** is any information relating to an identifiable person. A name is obvious, but so are an email address, an online identifier such as a cookie ID, and a location. Some categories, such as health data, biometric data and political opinions, get extra protection, because misuse does more harm.

Two roles matter. The **controller** decides why and how personal data is processed. The **processor** handles it on the controller's behalf under a contract. Harbourview is the controller of its customers' details. The email service it uses to send tickets is a processor. Each has duties, and a controller stays responsible for choosing processors that protect the data.

### The principles that shape security work

Article 5 sets out six principles for processing personal data and adds a seventh duty, accountability, in its second paragraph. The six are: lawfulness, fairness and transparency; purpose limitation, meaning data is collected for a stated purpose and used for that purpose; data minimisation, meaning you collect only what you need; accuracy; storage limitation, meaning you do not keep data longer than needed; and integrity and confidentiality. The seventh, accountability, means you must be able to show you comply.

For a security professional, "integrity and confidentiality" is the principle that applies most directly. It requires appropriate technical and organisational measures to protect the data, such as encryption and access control. But the others matter too. Data minimisation and storage limitation are security measures in disguise: data you never collected, or have already deleted, cannot be stolen.

Processing also needs a **lawful basis**, one of six reasons the law accepts, such as the person's consent, the need to carry out a contract, or the organisation's legitimate interests. Choosing and recording the basis is a legal task, but you should know that it exists.

### People's rights

The GDPR gives people rights over their data, including the right to access it, correct it, have it erased, restrict its use, take it to another provider, and object to its use. To honour them an organisation must be able to find a person's data in every system. This is a data-mapping problem, and security teams are often asked to help with it: if customer details sit in a spreadsheet nobody remembers, an erasure request cannot be honoured. Requests must normally be answered within a month, so the search has to be quick.

### The breach rule

Article 33 says that when a personal data breach occurs, the controller must notify the supervisory authority without undue delay and, where feasible, within **72 hours** of becoming aware of it, unless the breach is unlikely to result in a risk to people. A late notification must explain the delay. A processor that finds a breach must tell the controller without undue delay. The notice must at least describe the nature of the breach, the approximate number of people and records affected, a contact point, the likely consequences and the measures taken. If you do not have all of this at once, you may provide it in stages. Article 34 adds that if the breach is likely to result in a high risk to people, the affected individuals must be told without undue delay too.

The clock starts when the organisation becomes aware, not when the investigation ends. The most serious infringements can bring fines of up to 20 million euros or 4% of worldwide annual turnover, whichever is higher. You should also know that deciding whether a breach must be reported is a legal judgement made by the organisation, so your job is to give accurate facts quickly.

### In practice

Keep a **record of processing**: a list of what personal data you hold, why, where it is stored, who can see it and how long you keep it. You cannot protect or delete what you have not mapped. Set a retention period for each data set and delete on schedule.

Add the 72-hour clock to your incident response plan, and write down the moment of awareness as soon as it happens:

```text
Incident IR-2041  personal data exposed on a misconfigured storage bucket
Aware at:         2026-03-02 09:15 UTC
Notify DPA by:    2026-03-05 09:15 UTC (72 hours)
```

"DPA" here means data protection authority, the supervisory authority. Before any processing likely to be high risk, such as large-scale monitoring of people, the law requires a **data protection impact assessment (DPIA)**, a structured review of the risks to people and how you will reduce them.

### Common mistakes

- Thinking GDPR is only about consent, and ignoring security, retention and breach reporting.
- Starting the 72-hour clock at the end of the investigation instead of when the organisation became aware.
- Not knowing where personal data lives, so access and erasure requests cannot be met.

### Key ideas

- Personal data is any information relating to an identifiable person, and the controller decides why it is processed while the processor acts for it.
- The Article 5 principles include minimisation, storage limitation and integrity and confidentiality, all of which affect security.
- People have rights over their data, and honouring them requires knowing where it is.
- A reportable breach goes to the supervisory authority within 72 hours of awareness, and affected people must be told when the risk is high.
- Keep a record of processing and add the 72-hour clock to your incident plan.

### Key terms

- **Personal data**: information relating to an identifiable person.
- **Controller / processor**: who decides the purpose of processing, and who processes for them.
- **DPIA**: an assessment of privacy risk before high-risk processing.
- **Supervisory authority**: the national regulator that receives breach reports and enforces the law.

## Lesson 3: Industry standards: PCI DSS and HIPAA

Harbourview's bank has sent a form asking whether the company stores card numbers. A different company, a clinic's online booking system, would face a different set of questions about patient records. Some sectors have their own rules because the data is especially sensitive or valuable. This lesson teaches you the two you will meet most: **PCI DSS** for payment cards and **HIPAA** for health information in the United States. For each you should be able to say who it applies to, what it requires and how organisations show they comply.

### PCI DSS: protecting card data

The Payment Card Industry Data Security Standard applies to any organisation that stores, processes or transmits cardholder data. It is not a law. The card brands require it, and the bank that handles your payments, called the acquirer, enforces it through your contract. A breach of card data, or a failure to comply, can mean fines passed down to you, higher fees or loss of the ability to take cards. The current version is 4.0.1. Version 4.0 added new requirements, some of which became mandatory on 31 March 2025, so always check which version your assessor is using.

The standard has twelve requirements grouped under six goals. Put in plain terms, they ask you to install and maintain network security controls, apply secure configurations, protect stored account data, encrypt card data when it crosses open networks, protect against malware, develop and maintain secure software, restrict access by business need to know, identify and authenticate users, restrict physical access, log and monitor access, test security regularly, and support it all with policies.

Two rules are worth remembering. After a payment has been authorised, you must never store **sensitive authentication data**: the card security code, the full magnetic stripe data or the PIN. And wherever you store the card number itself, the **primary account number (PAN)**, it must be unreadable, using strong encryption or tokenisation, which replaces the number with a meaningless stand-in that is useless to a thief.

How you prove compliance depends on how many card payments you handle. Smaller merchants complete a **Self-Assessment Questionnaire (SAQ)**. Larger ones are assessed by a **Qualified Security Assessor (QSA)**, who is approved by the PCI Security Standards Council and writes a **Report on Compliance (ROC)**.

### HIPAA: protecting health information

HIPAA is a United States law. It applies to **covered entities**, which are healthcare providers, health plans and clearinghouses, and to their **business associates**, which are vendors that handle health data for them. Its **Security Rule** covers **electronic protected health information (ePHI)** and requires administrative, physical and technical safeguards. In practice that means a documented risk analysis, access control, audit controls that record who looked at what, and protection of data in transit. The rule is deliberately flexible: it does not name products, but asks that safeguards fit the size and risks of the organisation, which is why the documented risk analysis is the foundation of everything else.

Its **Breach Notification Rule** requires covered entities to notify affected individuals without unreasonable delay and no later than 60 days after discovering a breach, and to tell the Department of Health and Human Services too: within 60 days for breaches of 500 or more people, and in an annual report for smaller ones. A business associate that handles ePHI must sign a **business associate agreement**, a contract that obliges it to protect the data.

### Reducing scope

The most effective thing you can do with either standard is to have less of the regulated data. For cards, that means using a hosted payment page or tokenisation from the payment provider so card numbers never reach your servers. Systems that do handle card data should sit on a segmented network, separated from the rest, so the compliance work covers a few machines and not the whole company. A useful picture is a fence around the cardholder data environment: every system inside the fence is audited and hardened, every system outside it must not be able to reach card data, and the fewer systems inside, the cheaper the audit. For health data, the same logic applies: keep ePHI in as few systems as possible and know exactly where it is. That includes copies people forget: exports saved to laptops, reports emailed to staff and backups. A system you did not know held ePHI is a system you have not secured, and it is exactly what an investigator looks for after a breach.

### In practice

Build a table that maps each requirement you are subject to onto the control you have and the evidence that proves it:

```text
PCI DSS req.  Control in place                         Evidence
1             Firewall rule review, quarterly          Ticket FW-118, export dated 2026-01-10
8             MFA on all admin access to card systems  Identity provider policy screenshot
10            Logs sent to SIEM, kept 12 months        SIEM retention setting, sample query
```

Each row is a claim an auditor will test. Requirement 1 concerns network security controls, requirement 8 identifying and authenticating users, and requirement 10 logging and monitoring. A claim without an evidence item in the last column is not yet a control you can prove.

For HIPAA, run and document a risk analysis, using the method from the risk assessment module, and keep it current. The analysis is the document an investigator asks for first after a breach.

### Common mistakes

- Assuming PCI DSS only matters for large retailers. Any merchant that takes cards is in scope.
- Keeping card data "just in case", which widens scope and breach impact.
- Treating HIPAA as only a privacy form to sign, and missing the technical safeguards.

### Key ideas

- PCI DSS is enforced by the card brands through the acquiring bank, not by law, and has twelve requirements.
- Never store sensitive authentication data after authorisation, and make stored PANs unreadable.
- Smaller merchants use an SAQ, and larger ones a QSA's Report on Compliance.
- HIPAA covers covered entities and business associates, and its Security Rule requires administrative, physical and technical safeguards for ePHI.
- Reducing the amount and location of regulated data is the best way to reduce the work.

### Key terms

- **PAN**: the primary account number printed on a payment card.
- **QSA**: a Qualified Security Assessor, certified by the PCI Security Standards Council.
- **ePHI**: electronic protected health information.
- **Business associate**: a vendor that handles health data for a covered entity.

## Lesson 4: SOC 2 and customer assurance

A large retailer wants to buy Harbourview's booking platform. Before it signs, its security team sends a 200-question spreadsheet. The sales manager forwards it to you with the words "can we just send them our SOC 2?" That sentence is common. This lesson teaches you what a SOC 2 report is, what it covers, how Type 1 and Type 2 reports differ, how the work is done, and how it relates to ISO/IEC 27001, so you can answer customers accurately.

### What a SOC 2 report is

SOC 2 is a reporting framework from the AICPA, the American Institute of Certified Public Accountants. An independent firm of certified public accountants examines your controls and issues a **report** giving its opinion. This is an **attestation**, a professional's statement about what they tested, and it is not a certification. A company does not "have SOC 2" in the way it holds a licence. It has a report covering a stated system and period, and that report can contain findings.

It is a customer-assurance document, not a law. A customer who has to trust you with its data can read one report instead of sending you a long questionnaire, and many business customers now ask for it before they sign. The report also has a defined date range and a stated system, so read both before relying on it: a report that ended eighteen months ago, or that covers a different product, tells you much less than the cover page suggests. When you read a supplier's report as a customer, look at the system description, the exceptions and the list of complementary user entity controls, which are things the report expects you to do on your side, such as managing your own users' access.

### The Trust Services Criteria

The report is organised around the **Trust Services Criteria**, five categories: **security**, **availability**, **processing integrity**, **confidentiality** and **privacy**. Security is always included, and the other four are optional. You and your customers choose which to add. A booking platform that promises customers its site will be up might include availability. A company that processes sensitive customer files might add confidentiality.

Importantly, you describe your system and design your own controls, then the auditor tests them. This is different from PCI DSS, which gives a fixed list. Typical controls include regular user access reviews, a controlled process for changes to systems, vulnerability management, incident response, vendor management, backup tests and security awareness training.

### Type 1 and Type 2

A **Type 1** report says whether your controls are suitably designed at a single date. A **Type 2** report says the same and also tests whether they actually operated over a period, commonly somewhere between three and twelve months. Customers usually want Type 2, because a control that worked on one day tells them little about the rest of the year. A first-time company often starts with Type 1 to get something to show quickly and moves to Type 2.

The process runs in a rough order. You define the scope and the system description, choose which criteria to include, and list the controls you will rely on. Then you run a readiness assessment to find gaps, fix them, and begin the observation period for a Type 2 report. During that period you collect evidence as the controls operate. At the end, the auditor tests a sample and writes the report. Because the period runs for months, a gap found halfway through cannot be erased: it is fixed from that point and may still appear as an exception, so fixing gaps before the period begins is worth the delay.

The report may contain **exceptions**, places where a control did not work as described, such as an access review that was missed in one quarter. Customers read these closely. An exception is not automatic failure, but it must be explained, and a company that tests honestly and fixes the cause generally looks better than one that avoids testing.

### ISO/IEC 27001, the other route

ISO/IEC 27001 takes a different approach. It is a standard for an **information security management system (ISMS)**, the set of policies, processes and risk management that an organisation runs to manage its security. An accredited certification body audits it and, if it passes, issues a **certificate**. Where SOC 2 results in a detailed report that customers read, ISO 27001 results in a certificate and a statement of scope. Many organisations hold both, because customers differ in what they ask for.

### In practice

Answer a customer questionnaire from your control list, not from memory, and share the report only under a non-disclosure agreement, because it describes your systems. Choose a cadence you can sustain: a control that says "reviewed quarterly" must be reviewed every quarter, with a record. An example of a well-recorded control:

```text
Control CC6.2   Quarterly user access review
Population:     all accounts in the customer billing system (84 users)
Performed by:   IT manager, reviewed with each department head
Evidence:       signed review spreadsheet, removal tickets for 3 leavers
```

The reference "CC6" belongs to the group of common criteria dealing with logical and physical access, and the example reference is for illustration, so check the current criteria for the exact numbering. A **readiness assessment** before the real audit finds gaps while there is still time to fix them. Be careful about what you tell a customer in the meantime. Saying "we are going through SOC 2" is accurate while the audit is under way. Saying "we are SOC 2 compliant" before a report exists is a claim you cannot support, and sales teams sometimes make it without realising.

### Common mistakes

- Writing controls that are more ambitious than what the team really does, then failing the test.
- Treating SOC 2 as a one-off project instead of a continuous programme.
- Calling a SOC 2 report a "certification", or assuming it covers all of your systems when it covers only the described scope.

### Key ideas

- SOC 2 is an attestation by an independent accountant, not a certification and not a law.
- It uses five Trust Services Criteria categories, with security always included.
- Type 1 tests design at a date, and Type 2 tests operation over a period, and customers usually want Type 2.
- You define your own controls, so write ones you can really perform and record them.
- ISO/IEC 27001 is an accredited certification of a management system, and many firms hold both.

### Key terms

- **Attestation**: an independent professional's opinion on your controls.
- **Trust Services Criteria**: the categories SOC 2 tests (security, availability, processing integrity, confidentiality, privacy).
- **Type 1 / Type 2**: design at a date, versus operating effectiveness over a period.
- **Exception**: a test result where a control did not work as described.

## Lesson 5: Collecting audit evidence

The auditor arrives for Harbourview's SOC 2 Type 2 audit and opens with a list: show the access reviews for the last year, 25 change tickets, the backup test results and proof that new staff took security training. An auditor cannot take your word for any of it. This lesson teaches you what counts as good evidence, how auditors sample, how to collect evidence from systems so it is trustworthy, and how to track the gaps you find.

### What good evidence looks like

Evidence comes in several forms: **documents** such as policies and procedures, **configuration** such as settings and exports, **records** such as tickets, approvals and training completion, **logs**, and **observation**, where the auditor watches a process happen. Good evidence has five qualities. It is **relevant** to the control being tested. It is **complete**, covering the whole period. It is **dated**. It shows its **source system**. And it is hard to alter.

Compare two pieces of evidence for the same control, "administrators use multi-factor authentication". A screenshot with no date and no account name proves little: anyone could have taken it at any time. An export from the identity provider that lists each administrator with the multi-factor method and a timestamp is much stronger, because it shows the system's own data. Evidence from a system can still mislead if you do not say how it was produced, so note the query, the filter and the date range used for each export, in a line beside the file. A reviewer who sees "all administrators, exported 2 March, no filters" can trust it. A reviewer who sees a list with no explanation will ask how it was made.

### Populations and samples

For controls that happen repeatedly, such as change approvals, an auditor does not check every instance. They test a **sample** drawn from the **population**, for example 25 tickets from 300. Be ready to produce the full list, because the auditor chooses the sample from it and not from a list you picked. If the population is incomplete or cannot be exported, the auditor cannot trust the sample, and you may be asked to redo it.

The auditor's checklist of what to supply is the **provided-by-client (PBC) list**, also called an evidence request list. Each item has a deadline. Work through it early, because items that need data from other teams take longest.

It also helps to agree a single point of contact for the audit. Without one, the auditor asks five people the same question and receives five slightly different answers, which creates apparent inconsistencies that take days to explain. The contact collects requests, assigns them to owners, checks the evidence for dates and system names, and sends it in one place. Treat this person as the audit's editor: their job is to make sure what leaves the building is accurate, complete and consistent with what was sent before.

### Finding and tracking gaps

A **gap** is any place where you fall short: a requirement with no control, a control with no evidence, or a control that failed. Gaps are normal, and finding them before the auditor does is the point of preparation. Record each one with a description, a risk rating, an owner and a due date, and track it to closure. Rank by risk and effort, so a high-risk gap with a cheap fix goes first. Review the log at a regular meeting with the owners, and close each item only when evidence shows the fix works, for instance a new export showing multi-factor authentication on all administrator accounts, and not merely when someone says it is done.

Sometimes a stated control is not practical, for example when a legacy system cannot support multi-factor authentication. A **compensating control**, an alternative safeguard that meets the intent of the requirement, can be accepted, but only if the assessor agrees, and you should document why the original control cannot be used.

### Evidence must be honest

Never create evidence after the fact. If an approval was not recorded at the time, back-dating one turns a control weakness into an integrity problem, which is much more serious, and auditors are trained to spot it. Show the gap, show the plan, and let the control operate correctly from now on. Auditors accept honest gaps with a credible plan far more readily than evidence that looks tidy but cannot be traced to a system. The reason is simple: the whole value of an audit rests on the auditor trusting your records, and one doctored item gives them a reason to doubt all the others.

### In practice

Keep one folder per control, with a consistent naming scheme such as `CC6.2-access-review-2026-Q1.pdf`, and never edit evidence after it is saved. Pull evidence from systems, not people. Export a membership list from the directory instead of retyping it. This PowerShell command, run on a domain you are authorised to administer, lists the members of the Domain Admins group and saves them to a dated file:

```powershell
Get-ADGroupMember -Identity "Domain Admins" |
    Select-Object Name, SamAccountName |
    Export-Csv -Path .\domain-admins-2026-03-02.csv -NoTypeInformation
```

`Get-ADGroupMember` reads the group from Active Directory, `Select-Object` keeps the two fields you need, and `Export-Csv` writes them to a file. The date in the file name and the file's own timestamp show when the export was made. Record who ran it and where the file came from.

Then keep a gap log:

```text
Gap  Requirement           Finding                          Risk   Owner     Due
G1   MFA for admin access  Not enforced on 2 legacy admins  High   IT lead   2026-04-15
G2   Log retention         Logs kept 90 days, 12 required   Medium SecOps    2026-05-30
G3   Training records      3 new hires not recorded         Low    HR        2026-04-30
```

When you hand evidence to the auditor, give only what they requested, use the agreed secure channel, and keep a copy of what you sent.

### Common mistakes

- Creating evidence after the fact, such as back-dating an approval. This can turn a finding into an integrity problem.
- Collecting screenshots that show no date, system or user.
- Hiding gaps instead of recording them with a remediation plan.

### Key ideas

- Evidence takes the form of documents, configuration, records, logs and observation, and good evidence is relevant, complete, dated, sourced and hard to alter.
- Auditors sample from a full population that you must be able to produce.
- The PBC list is the auditor's request list. Start it early.
- Record every gap with a risk, owner and date, and use compensating controls only with the assessor's agreement.
- Never create or back-date evidence.

### Key terms

- **Evidence**: proof that a control exists and works.
- **Population / sample**: all items of a kind, and the subset an auditor tests.
- **PBC list**: the evidence request list from the auditor.
- **Compensating control**: an alternative control that meets a requirement's intent.

## Lesson 6: Mapping one control to many frameworks

By its second year Harbourview answers to GDPR, PCI DSS and SOC 2 at once, and the same quarterly access review is requested three times in three formats. Doing the work separately for each framework wastes effort and creates conflicting records. This lesson teaches you how mature teams build one set of controls and map it to every requirement it satisfies, and how to do it without fooling yourself about what each control really covers.

### One control, many requirements

A **control** is something you do or enforce, such as "multi-factor authentication is required for all administrator accounts". A **requirement** is what a framework asks for. The two are different things, and one control often satisfies requirements in several frameworks at once. The access review that supports SOC 2's logical access criteria also answers PCI DSS's requirements for managing user accounts and HIPAA's rule on information access management.

This is why building a **unified control framework** pays off. It is a single internal list of controls, written once in your own words, with an owner and a recurring piece of evidence for each. Every audit draws from it. It removes duplicate evidence requests, and it prevents the situation in which the same control is described differently in three documents.

### Crosswalks and coverage

A **crosswalk**, or control mapping, is a table that links your controls to the requirements of each framework. Published crosswalks exist, and they are a useful starting point. But they are guides and not proof: you still have to confirm that your control meets the intent of each requirement, because frameworks differ in wording and detail.

Mappings are rarely exact. A control may meet one requirement fully and another only in part. So record the **coverage** for each link as full, partial or none, and write down what is missing when it is partial. The honest "partial" is the most useful entry in the table, because it points at work still to do.

### Scope and the strictest standard

Even when the control is the same, the places it must run are not. PCI DSS applies to the environment that handles cardholder data, HIPAA to systems holding ePHI, and SOC 2 to the system you described in your report. A quarterly access review that covers the office network but not the payment environment satisfies nothing in the payment environment. Check scope for every mapping.

Scope also moves over time. A new payment feature may bring a new system into the cardholder data environment, a new clinic customer may bring ePHI into a platform that had none, and an acquisition may add whole networks. Each time, ask which frameworks now apply to the new system and whether its controls are mapped. Teams that ask this when the project is planned add controls cheaply, and teams that ask it at audit time find the gap when it is expensive.

Where frameworks demand different things, such as different log retention periods, the simplest policy is usually to adopt the **strictest** requirement as your standard, if that is practical. One retention setting that meets all of them is easier to run and defend than three.

### Keeping the mapping alive

A crosswalk is a document that goes out of date. Frameworks release new versions, your systems change, and staff leave. Assign an owner, review the mapping on a fixed schedule, and update it when a framework changes. When PCI DSS moved from version 3.2.1 to 4.0, for example, organisations with a crosswalk could see at once which controls needed new evidence, while those without one started from nothing. A stale crosswalk is worse than none, because it gives false confidence.

One habit keeps it honest: when you add or change a control, update the mapping in the same piece of work, the way developers update tests when they change code. If mapping is a separate yearly project, it will always be behind. Also let the people who run the controls read the table. They will notice quickly when a row describes something the team no longer does, and that is exactly the kind of error that otherwise appears first in front of an auditor. A final tip: keep the mapping in a form people can search and filter, such as a spreadsheet or a GRC tool, because the questions you will be asked are of the form "which controls cover requirement X" and "which frameworks does control Y support", and both are quick to answer from a table and slow to answer from a document.

### In practice

Here is a small crosswalk for one control, written with invented references. Check the current framework versions for exact requirement numbers:

```text
Control C-07  Quarterly user access review
Owner: IT manager     Evidence: signed review sheet, removal tickets

Framework   Requirement area                    Coverage
SOC 2       Logical access (CC6 criteria)       Full
PCI DSS     Review of user accounts             Full (cardholder systems only)
HIPAA       Information access management      Partial (add ePHI-system list)
GDPR        Security of processing (Art. 32)    Partial (supports, not sufficient alone)
```

Read the table row by row. SOC 2 and PCI DSS are fully met, though PCI DSS only for the cardholder systems, which is a scope note. HIPAA is partial because the review does not yet include the systems that hold health data. GDPR's Article 32 asks for appropriate security measures, and this control supports that but cannot satisfy it alone.

To build one, follow these steps:

1. List your controls once, each with an owner and a recurring evidence item.
2. For each framework in scope, walk through its requirements and attach the controls that meet them.
3. Mark gaps: requirements with no control, or only partial coverage, go on the gap log from lesson 5.
4. Store evidence once and reference it from every framework, so one access-review export serves all three audits.

### Common mistakes

- Copying a vendor's crosswalk without checking that your control really meets each requirement.
- Assuming one framework's pass proves another. A SOC 2 report does not make you PCI DSS compliant.
- Forgetting scope: a control that exists in the office network but not in the payment environment satisfies nothing there.
- Letting the mapping go stale when frameworks release new versions or your systems change.

### Key ideas

- One control can satisfy requirements in several frameworks, so write controls once and map them.
- A unified control framework gives every audit one source of truth and removes duplicate requests.
- A crosswalk is a guide. Record coverage as full, partial or none, and write down what is missing.
- Scope differs by framework, so check that the control runs where each framework needs it.
- Adopt the strictest requirement where practical, and review the mapping regularly.

### Key terms

- **Crosswalk**: a table mapping your controls to the requirements of one or more frameworks.
- **Unified control framework**: one internal control set used for all audits.
- **Coverage**: how fully a control meets a requirement (full, partial or none).
- **Scope**: the systems, data and people a framework's requirements apply to.
