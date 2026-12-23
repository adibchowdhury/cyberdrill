# Module 7: Security Frameworks and Policy

A security programme is more than a list of tools. Organisations need an agreed way to decide what to protect, which controls to put in place and how to prove it to customers, auditors and their own board. Frameworks give them a shared structure, and policies turn that structure into rules people follow. This module covers why frameworks exist, the NIST Cybersecurity Framework, the CIS Critical Security Controls, ISO/IEC 27001 and the certifications around it, and the policy documents every organisation needs. Version details below were current when this module was written; always check the publisher's site for the latest version.

## Lesson 1: Why frameworks exist

Imagine you are the first person asked to look after security at Brightwell Accounting, a made-up firm of fifty people. There is no security team, no policy and no list of what the firm owns. Where do you start? You could read about attacks and fix whatever sounds scary, but you would almost certainly miss something important, and you could not show your manager what had been done or what was left. A **framework** solves this: it is a structured set of good practice that many experienced people have agreed on, so you do not have to invent a programme from nothing. By the end of this lesson you will be able to explain what a framework is, name the different kinds, and describe what compliance does and does not prove.

### What a framework gives you

A framework describes what a good security programme covers. It groups **controls**, the specific safeguards such as "require multi-factor authentication for remote access", under headings so that nothing important is forgotten. It also gives everyone the same vocabulary. When a manager, an auditor and an engineer all say "access control", they mean the same set of things. And it makes progress measurable: instead of "we are getting better", you can say "we now meet twelve of the eighteen areas".

Think of how a pilot uses a checklist. The checklist does not fly the plane, and the pilot still needs skill, but it stops the pilot forgetting a step on a busy day. Frameworks play that role for a security programme.

### Three kinds of framework

Not every framework has the same status, and knowing the difference prevents confusion in meetings. Some are **voluntary guidance** that you adopt because it helps. The NIST Cybersecurity Framework and the CIS Controls, which you will study in the next two lessons, are of this kind. Some are **certifiable standards**, where an independent auditor checks you against the document and issues a certificate if you pass. ISO/IEC 27001 is the best-known example. And some are **legal or contractual requirements** that you must meet whether you like them or not: PCI DSS applies to organisations that handle payment card data, HIPAA covers certain health information in the United States, and the GDPR protects the personal data of people in the European Union.

Often an organisation uses more than one. Brightwell might follow CIS Controls to decide what to do, while a customer contract requires it to answer questions in a form that maps to ISO 27001.

### Compliance is not the same as security

**Compliance** means meeting the requirements of a law, standard or contract. It is valuable, because it often brings in money and avoids fines, but be careful with it. Meeting a framework's checklist shows that you did certain things at a particular point in time. It does not guarantee that you are secure today, because systems change and attackers look for the gaps the checklist did not consider. A compliant organisation can still be breached. The healthy attitude is to treat compliance as a minimum that supports security, not as the goal.

### Matching the programme to the organisation

A **risk-based approach** chooses controls according to what the organisation actually has to lose. A fifty-person accounting firm and an international bank hold different assets, face different attackers and have very different budgets, so they should not run identical programmes. A framework is designed to be scaled: you pick the parts that matter most for you and do them well, then grow.

That choice needs someone to make it. **Governance** is how an organisation sets direction and holds people accountable for security: who owns it, who approves the policies, and who reports to leadership. Without governance, technical work has no sponsor, and controls decay when nobody is responsible for them.

### Finding the gaps

The usual way to start with a framework is a **gap analysis**. You compare what the organisation does today against what the framework asks, area by area, and write down what is missing. The result is a prioritised list: the largest risks and cheapest fixes first. A gap analysis is also something you can show to a board in one page, which is why it is often the first deliverable of a new security role.

Frameworks are also a hiring signal. Job advertisements mention NIST, CIS and ISO 27001 often, and the CompTIA Security+ exam objectives cover frameworks, governance and compliance, so understanding them helps with both interviews and exams.

### In practice

When a manager asks "are we secure?", a framework lets you answer with specifics: "We meet these ten safeguards, we are missing these four, and here is the order we propose." That sentence is much more useful than "mostly".

When a customer sends a security questionnaire, the questions usually follow a framework. Recognising the common ones lets you answer faster and more honestly, and you can reuse the answers.

To compare two frameworks for a small company, ask four questions: how large is the company, how much effort does it take to adopt, does a customer or regulator require it, and does it come with a certificate anyone will accept?

### Common mistakes

- Treating a framework as a purchase to tick off instead of a continuing programme.
- Adopting the most demanding framework when the organisation has no security staff to run it.
- Confusing compliance with security, and stopping work once the audit passes.
- Choosing a framework without asking which one customers or regulators actually require.

### Key ideas

- A framework is a structured set of good practice that groups controls so nothing important is missed.
- Frameworks can be voluntary guidance, certifiable standards or legal and contractual requirements.
- Compliance shows you met a checklist at one point in time. It is not a guarantee of security.
- A risk-based approach scales the programme to what the organisation has to lose.
- A gap analysis compares today's practice with a framework and produces a prioritised list.

### Key terms

- **Framework**: a structured set of security practices.
- **Control**: a specific safeguard that reduces risk.
- **Compliance**: meeting the requirements of a law, standard or contract.
- **Governance**: setting direction and accountability for security.
- **Gap analysis**: comparing current practice with a target.

## Lesson 2: The NIST Cybersecurity Framework

The first framework most people meet is the **NIST Cybersecurity Framework**, usually shortened to the CSF. It is published free of charge by the US National Institute of Standards and Technology (NIST), and version 2.0, released in February 2024, is the current one. It is widely used well outside the United States because it is written in plain language and does not tell you which products to buy. By the end of this lesson you will be able to name the six Functions, explain Profiles and Tiers, and use the CSF to describe where a small firm stands and where it wants to be.

### What the CSF is and is not

The CSF describes **outcomes**: statements of what a healthy security programme achieves, such as "assets are inventoried" or "backups are tested". It says what to achieve, not exactly how, so a ten-person firm and a hospital can both use it, each choosing methods that suit their size. It is guidance, not a law, and not a certification. NIST does not certify anyone against it, so the phrase "CSF compliant" has no official meaning, and a vendor who claims it is using the words loosely.

CSF 2.0 is written for all organisations. Version 1.x was aimed at critical infrastructure such as power and water, but the update was widened, and NIST publishes quick-start guides, including one for small businesses.

### The six Functions

The top level of the CSF is six **Functions**. Think of them as the lifecycle of a security programme:

| Function | The question it answers |
| --- | --- |
| Govern | Who decides, and what are our strategy, roles and policies? |
| Identify | What do we have, and what are the risks to it? |
| Protect | What safeguards stop or limit harm? |
| Detect | How do we find out something has gone wrong? |
| Respond | What do we do when it has? |
| Recover | How do we get back to normal? |

**Govern** is new in version 2.0 and covers strategy, expectations, roles, policy and oversight. It sits in the middle of the others because without it the technical work has no owner. The other five were in earlier versions, and they follow the sequence of an incident: you identify what you have, protect it, detect problems, respond and recover.

Each Function is divided into **Categories**, such as "Asset Management" under Identify, and each Category into **Subcategories**, which are the individual outcome statements. Together these are called the Core. NIST offers the full Core as a downloadable spreadsheet, which makes it easy to use as a checklist.

### Profiles: where you are and where you want to be

A **Profile** is a description of your outcomes in terms of the Core. Your **Current Profile** records which outcomes you achieve today. Your **Target Profile** records which ones you want to achieve, chosen according to your risks, resources and what the business needs. The difference between the two is your gap analysis, in the language of the CSF. For Brightwell, a Current Profile might say "we have no list of laptops and no tested restore", and the Target Profile might say "within a year, a maintained list and a restore test every quarter".

### Tiers: how rigorously risk is managed

**Tiers** describe how well and how consistently an organisation manages cyber risk, from Tier 1 (Partial) through Tier 2 (Risk Informed) and Tier 3 (Repeatable) to Tier 4 (Adaptive). A Tier 1 organisation handles risk in an ad hoc way and may not even know its risks. A Tier 4 organisation adapts continuously to what it learns. Tiers are not grades to chase for their own sake. A small firm with a modest risk may be perfectly well served at Tier 2 and should not spend money to reach Tier 4 without a reason.

### Reading one outcome in practice

It helps to see how a vague outcome turns into work. Take the Identify outcome about asset management. For Brightwell it becomes a concrete question: can anyone say how many laptops the firm owns, who has each one and which operating system version it runs? If the answer is "roughly", that outcome is not yet achieved. The fix is small and specific: a spreadsheet, an owner who updates it whenever a laptop is bought or returned, and a monthly check against what the management tool reports. Notice that the CSF never told you to use a spreadsheet. It told you the outcome, and you chose the method. That freedom is the CSF's strength, and also why two organisations can both claim to meet the same outcome in very different ways, so always ask for the evidence.

### Why the Functions run together

It is tempting to read the six Functions as a staircase you climb in order, but the framework is better understood as a loop with Govern in the middle. A lesson learned in Recover, say that the restore took two days instead of two hours, feeds back into Identify as a risk and into Govern as a changed priority. Likewise, a new system introduced by the business must be identified and protected from its first day, even though the rest of the programme is busy detecting and responding. Thinking this way stops a common failure: finishing Protect and declaring the job done.

### Related NIST publications

NIST publishes many documents that sit beneath the CSF, and the CSF points to them. **SP 800-53** is a detailed catalogue of security and privacy controls, used heavily by US government systems. **SP 800-61** covers incident response (its current revision, Rev. 3, is written to fit the CSF 2.0 Functions), and you will meet it again when you study incident response. **SP 800-63** covers digital identity, including password and authentication guidance. You do not need to read them cover to cover, but you should know they exist and what each is for, because job postings and audits mention them.

### In practice

Map your existing work to the six Functions to see the shape of your programme. Backups and tested restores belong to **Recover**. Log monitoring belongs to **Detect**. An asset inventory belongs to **Identify**. A written security policy belongs to **Govern**. This often shows that an organisation is strong in Protect, because buying tools is easy, and weak in Detect and Respond, because those take people and practice.

To use the CSF for a small firm, follow three steps. Write a Current Profile in plain language. Pick a Target Profile of a few outcomes per Function, not the whole Core. Turn each gap into a task with an owner and a date. Use the NIST CSF website as your working reference.

### Common mistakes

- Believing the CSF is a certification. NIST does not certify anyone against it, and "CSF compliant" has no official meaning.
- Reading the Functions as a one-time sequence. They run in parallel and repeat.
- Skipping Govern because it feels like paperwork. Without an owner and a policy, the technical work stalls.

### Key ideas

- The CSF 2.0 has six Functions: Govern, Identify, Protect, Detect, Respond and Recover.
- It describes outcomes, not methods, so it fits any size of organisation.
- A Current Profile and a Target Profile together give you a gap analysis.
- Tiers show how rigorously risk is managed and are not a score to maximise.
- SP 800-53, 800-61 and 800-63 are related NIST publications for controls, incident handling and identity.

### Key terms

- **Function**: one of the six top-level groups in CSF 2.0.
- **Profile**: a description of current or target outcomes.
- **Tier**: how rigorous and well integrated risk management is.
- **Subcategory**: a single outcome statement within a Category.
- **Core**: the full set of Functions, Categories and Subcategories in the CSF.

## Lesson 3: CIS Critical Security Controls

The NIST CSF tells you what a programme should achieve but leaves open what to do first. The **CIS Critical Security Controls**, published by the Center for Internet Security, answer that question. They are a short, prioritised list of defensive actions, ordered so that the ones that stop the most common attacks come first. They are popular because they are practical and tied to real attack patterns. By the end of this lesson you will be able to describe how the Controls are organised, explain Implementation Groups, and choose a sensible starting point for a small organisation.

### Controls and Safeguards

Version 8, updated to version 8.1 in 2024, has **18 Controls**. A Control is a topic, and each one is broken into **Safeguards**, which are the specific actions. The first six give a feel for the order:

| Control | Topic |
| --- | --- |
| 1 | Inventory and control of enterprise assets |
| 2 | Inventory and control of software assets |
| 3 | Data protection |
| 4 | Secure configuration of enterprise assets and software |
| 5 | Account management |
| 6 | Access control management |

The later Controls cover vulnerability management, audit log management, email and web browser protections, malware defences, data recovery, network infrastructure management, network monitoring, security awareness training, service provider management, application software security, incident response, and penetration testing.

The order has a reason. You cannot protect assets you do not know you have, so inventories of hardware and software come first. You cannot configure securely what you have not listed, and you cannot manage accounts on systems you have not found. Each Control builds on the ones before it.

### Implementation Groups: matching effort to size

A list of 18 Controls and over 150 Safeguards would overwhelm a small organisation, so CIS sorts the Safeguards into three **Implementation Groups (IGs)**. **IG1** is called essential cyber hygiene. It is the baseline for small organisations with limited security staff and ordinary data, and it is designed to defend against the most common, untargeted attacks. **IG2** adds Safeguards for organisations with more complex environments and staff who manage them. **IG3** adds the rest, for organisations facing sophisticated attackers or holding very sensitive data. Each group includes the one before it, so IG2 contains all of IG1.

For Brightwell, with fifty people and no security staff, IG1 is the obvious place to begin. The point of the groups is to stop a small firm trying to do everything and finishing nothing.

### CIS Benchmarks

CIS also publishes **CIS Benchmarks**, which are detailed, consensus-based configuration guides for specific products: Windows Server, Ubuntu, Microsoft 365, web browsers, cloud platforms and many more. A Benchmark lists each setting, why it matters and how to check and change it. This is the practical way to carry out the secure configuration Control. Benchmarks usually come with two profiles, a basic Level 1 that suits most organisations without much loss of function, and a stricter Level 2 for higher-security environments. Not every recommendation suits every environment, which is why you test before applying one and keep a record of any exception and the reason for it.

### Seeing a Safeguard in action

A Safeguard is written as a single action you can check. The first one in Control 1 asks the organisation to establish and maintain an accurate, detailed inventory of its enterprise assets, meaning every laptop, server and network device. For Brightwell that means a list with the device name, owner, location and operating system, and a promise to review it on a schedule. Control 2 asks the same for software, so the firm learns that three people have installed a free file-sharing tool nobody approved. Control 4 then asks that each device is set up from a secure baseline, and Control 5 that every account belongs to a named person and is disabled when that person leaves. Following the order, each step produces the information the next one needs: the lists tell you what to configure, and the configured systems give you accounts worth managing. This is also why a missing inventory causes so many later failures, because the unlisted laptop is the one that never gets patched.

The Safeguards are deliberately short and checkable. "Is there a list, and when was it last reviewed?" has an honest yes or no answer, which is what makes the self-assessment later in this lesson possible.

### Working with other frameworks

The Controls come with mappings to other frameworks, including the NIST CSF and ISO 27001, which CIS publishes as spreadsheets. That is useful when you must report against more than one, because you can do the work once and report it several ways. If a customer asks about ISO 27001 and you have been working through CIS, a mapping lets you reuse your evidence and show the same work in the other framework's terms. Keep the mapping with your assessment so that the answer you give a customer matches the one you gave the last auditor.

### In practice

Start with IG1. For a small company the first wins are an asset list, a software list, multi-factor authentication on important accounts, automatic updates, backups that are tested by actually restoring them, and a way to remove access the day someone leaves.

Use a Benchmark to harden a server, and keep a record of each setting you changed and why. On a real server you would apply the Level 1 profile in a test copy first, check that the applications still work, then roll it out.

To self-assess, mark each IG1 Safeguard as done, partly done or not done. Report the percentage done to management as a simple progress measure, and update it each quarter.

### Common mistakes

- Jumping to advanced controls such as threat hunting before the inventory and patching basics exist.
- Applying a Benchmark in full without testing and breaking an application.
- Counting a Safeguard as done because a tool is installed, when it is not configured or monitored.

### Key ideas

- The CIS Controls are a prioritised list of 18 Controls, broken into specific Safeguards.
- Inventories come first because you cannot protect what you do not know you have.
- IG1 is essential cyber hygiene and the right start for a small organisation, and each group includes the one before.
- CIS Benchmarks are product-specific configuration guides, and Controls map to other frameworks.

### Key terms

- **Safeguard**: a specific action within a CIS Control.
- **Implementation Group (IG)**: a tier of safeguards sized to organisation type.
- **CIS Benchmark**: a configuration guide for a particular product.
- **Cyber hygiene**: the basic habits that prevent most common attacks.
- **Hardening**: changing a system's settings to reduce its attack surface.

## Lesson 4: ISO/IEC 27001 and certifications

A customer of Brightwell Accounting might ask: "Can you prove you protect our data?" Saying "we follow the NIST CSF" is a fair answer, but nobody independent has checked it. **ISO/IEC 27001** is different, because an outside auditor can examine your organisation against it and issue a certificate. That makes it the framework customers most often ask for by name. By the end of this lesson you will understand what the standard requires, how certification works, how it differs from SOC 2 and PCI DSS, and which certifications exist for people.

### An information security management system

ISO/IEC 27001 is the international standard for an **information security management system**, or **ISMS**. An ISMS is not a piece of software. It is the set of policies, processes and responsibilities an organisation uses to manage information security as an ongoing system, the way a quality management system keeps a factory's output consistent. The standard is built on the cycle of plan, do, check and act: you plan what to protect and how, carry it out, check whether it works, and act on what you find, then repeat.

The main clauses of the standard require specific things. You must define the **scope** of the ISMS, which says which parts of the organisation it covers. Leadership must show commitment. You must perform a **risk assessment** to find your risks and a **risk treatment** to decide what to do about each. You must set objectives, run internal audits, and hold management reviews. In other words, the standard cares as much about how you manage security as about the individual controls.

### Annex A and the Statement of Applicability

The 2022 edition lists reference controls in **Annex A**: 93 controls in four themes, organisational, people, physical and technological. You do not have to implement all of them. You choose the controls that your risk treatment shows you need, and you record the decision for each one, applicable or not, and the reason, in a document called the **Statement of Applicability**. Auditors read it first, because it shows how you reasoned. A related standard, ISO/IEC 27002, gives guidance on how to implement the controls. You cannot be certified against 27002, only against 27001.

### How certification works

**Certification** is carried out by an independent, accredited **certification body**, which audits your documents and your practice. The audit has two stages: a review of whether your ISMS is designed properly, then an examination of whether you really operate it, including interviews and samples of evidence. If you pass, you receive a certificate valid for three years, with smaller **surveillance audits** in between to check you have kept it up. The certificate names the scope, so it is important to read it. A certificate that covers only one office or one product tells a customer less than the words "ISO 27001 certified" suggest.

### What an audit asks of you

It is worth picturing the audit day, because it explains why the standard stresses evidence. An auditor does not simply read your policies. They pick a few controls and ask to see proof. For access control, they might ask for the list of leavers last quarter and for the dates their accounts were disabled. For training, they ask for the attendance records. For incidents, they ask for the last two incident reports and what changed afterwards. Where the evidence is missing, they record a nonconformity, which you must fix by an agreed date. So the most useful habit is to record what you do as you do it, in a form someone else can check, instead of trying to rebuild records the week before the audit.

### Related reports and standards

People confuse ISO 27001 with other assurance documents. **SOC 2** is a report, not a certificate. An independent auditor examines an organisation's controls against criteria from the AICPA, the American accounting body, and writes an opinion on them, called an **attestation**. SOC 2 reports are very commonly requested from software and cloud providers, especially in North America. **PCI DSS** is a standard set by the payment card industry, and it applies by contract to any organisation that stores, processes or transmits card data. It is not optional for those organisations, but it is also not a general security framework.

### Certifications for people

People hold certifications too, and employers use them to judge candidates. A common route for a defender starts with CompTIA Security+, then CySA+ for analysts. Later in a career, (ISC)² offers the SSCP and the CISSP, the latter aimed at experienced professionals. People who audit work often take an ISO 27001 Lead Auditor course. Exam content changes, so read the current objectives on the vendor's site before you choose. Employers value hands-on skill as much as the certificate, so use the certificates to organise your study, not to replace practice.

### In practice

A customer asks "Are you ISO 27001 certified?" Find out precisely what the question means: is it the whole company or one site, and which version of the standard does the certificate cover? The certificate states a scope, and your answer should match it.

To prepare for an audit, gather evidence: policies, access review records, training logs, the risk register and incident records. Auditors take samples, so the records need to be real and dated.

For a firm of fifty people, full certification may cost time and money it cannot yet afford. Following the CIS IG1 Safeguards first and aiming for ISO 27001 later is a reasonable path, and much of the IG1 work is evidence for the audit anyway.

### Common mistakes

- Writing policies only to pass the audit, then not following them.
- Setting a very narrow scope to make certification easy, which makes the certificate meaningless to customers.
- Mixing up ISO 27001 (certifiable requirements) with ISO 27002 (guidance that you cannot certify against).
- Saying a SOC 2 report is a certification.

### Key ideas

- ISO/IEC 27001 specifies an ISMS, managed by plan, do, check and act, and an organisation can be certified against it.
- The Statement of Applicability records which Annex A controls apply and why.
- Certification comes from an accredited body, lasts three years and has surveillance audits, and the scope matters.
- SOC 2 is an attestation report and PCI DSS is a contractual standard for card data.
- People certifications such as Security+, CySA+, SSCP and CISSP support, but do not replace, practical skill.

### Key terms

- **ISMS**: an organisation's system for managing information security.
- **Statement of Applicability**: the list of controls chosen and why.
- **Certification body**: an accredited organisation that audits and certifies.
- **Attestation**: an auditor's written opinion on controls, such as a SOC 2 report.
- **Scope**: the parts of the organisation a certificate covers.

## Lesson 5: Policies, standards and procedures

Frameworks tell you what to cover, but they are written for everyone. Your own organisation still has to decide what its rules are, write them down, and make sure people follow them. That is the job of **policies, standards and procedures**: documents that turn a framework's outcomes into specific instructions that staff can read and auditors can check. By the end of this lesson you will be able to tell the three apart, name the policies a first programme needs, and judge whether a policy is any good.

### Policy, standard and procedure

These three words are often mixed up, so learn the differences. A **policy** is a short, high-level statement of rules and intent, approved by senior management. It says what must happen and why, not how. Example: "All remote access requires multi-factor authentication." A **standard** sets specific, mandatory requirements that support a policy. Example: "MFA must use an authenticator app or security key, not text message." A **procedure** gives the step-by-step instructions for a task, such as how the help desk verifies a caller before resetting a password. A fourth kind, the **guideline**, is advice that is recommended but not mandatory.

{{visual:framework-to-evidence}}

The diagram follows one requirement from a framework down to a policy, a standard and a procedure, then back up as evidence. Follow it down first, then look at the old server to see what a gap looks like: a requirement exists, but nothing at the bottom proves it was carried out.

### Why keep them separate

The separation is not bureaucracy for its own sake; it is a practical way to keep documents short and accurate.

The layers change at different speeds. A policy changes rarely, because leadership's intent is stable. A standard changes sometimes, when the technology changes. A procedure changes often, because it is tied to the tools in use. Keeping them in separate documents also lets each be written for its reader: the board approves a one-page policy, the engineers follow a standard, and the help desk follows a procedure with screenshots. Keeping them in separate documents means that switching from one MFA product to another changes a procedure, and does not force the board to re-approve a policy.

### The policies a first programme needs

Typical policies in a first security programme are the following. An **acceptable use** policy sets out how staff may use company systems. An **access control and passwords** policy says who gets access and how accounts are protected. An **information classification and handling** policy explains how to label data and treat each label. An **incident response** policy says what to do and who to tell when something goes wrong. A **backup and recovery** policy covers what is saved and how often it is tested. A **patch and vulnerability management** policy sets how quickly updates are applied. A **remote work** policy and a **third-party and supplier security** policy cover staff outside the office and the vendors who touch your data. Many organisations also write a **data retention** policy and a **bring your own device (BYOD)** policy.

You will not need all of them on day one. For Brightwell, with fifty staff and no programme, a sensible first five are acceptable use, access control and passwords, incident response, backup and recovery, and patching. They address the most common causes of loss and are quick to enforce. Add the rest as the organisation grows.

### What makes a policy good

A good policy names an **owner**, a person responsible for keeping it up to date. It states a clear **scope**, so readers know who and what it applies to. It has a **review date**, so it is not forgotten, and it explains how to request an **exception**, because there are always legitimate cases the rule did not foresee. It uses plain language: "must" for requirements and no vague words such as "appropriate" unless they are defined.

A policy that nobody reads is useless. Staff must **read and acknowledge** the policies that apply to them, ideally at hiring and again each year, backed by awareness training. And the rules must be **enforced**. A policy that is ignored is worse than none, because in an audit or a legal case it shows that the organisation knew what it should do and did not do it.

### Policies and the risk register

Policies exist largely to control risks, so compare them with the **risk register**, the list of identified risks with an owner, a rating and a decision on each. If the register says "stolen laptops expose client data" and no policy requires disk encryption, there is a gap. If a policy exists for something that appears nowhere on the register, ask why it is there. This cross-check keeps the paperwork tied to real risk, and it gives you a good answer when someone asks why a rule exists: because it controls a named risk that leadership chose to treat.

### In practice

Write a policy in plain language on one or two pages. Put the purpose first, then the rules, then who owns it and when it is reviewed. If you cannot say it simply, the rule may not be clear enough to enforce.

Keep a document list that records version numbers, owner, approval date and next review date. Auditors ask for this first, and it saves you scrambling.

Test each policy by asking how you would know it was followed. If the answer is "we would not", either add a way to check it, such as a report or a review, or reconsider the rule.

### Common mistakes

- Copying a template without adjusting it, so the policy describes controls the company does not have.
- Writing policies so long and technical that nobody reads them.
- Having no named owner, so reviews never happen.
- Writing a rule you cannot enforce or monitor.

### Key ideas

- A policy states management's rules and intent, a standard sets specific mandatory requirements, a procedure gives the steps, and a guideline is optional advice.
- The layers change at different speeds, so keep them separate.
- A first programme needs about five core policies and can grow.
- A good policy has an owner, scope, review date and exception route, and is acknowledged and enforced.
- Policies should answer the risks on the risk register.

### Key terms

- **Policy**: a management-approved statement of rules and intent.
- **Standard**: specific mandatory requirements supporting a policy.
- **Procedure**: step-by-step instructions for a task.
- **Acceptable use policy (AUP)**: rules for how staff may use company systems.
- **Risk register**: a list of risks with owners, ratings and treatments.
