# Module 7: Security Frameworks and Policy

A security programme is more than a list of tools. Organisations need an agreed way to decide what to protect, which controls to put in place and how to prove it to customers, auditors and their own board. Frameworks give them a shared structure, and policies turn that structure into rules people follow. This module covers why frameworks exist, the NIST Cybersecurity Framework, the CIS Critical Security Controls, ISO/IEC 27001 and the certifications around it, and the policy documents every organisation needs. Version details below were current when this module was written; always check the publisher's site for the latest version.

## Lesson 1: Why frameworks exist

A framework is a structured set of good practice that organisations adopt instead of inventing a security programme from nothing. It saves effort, gives everyone the same vocabulary and makes progress measurable.

### Key ideas
- A **framework** describes what a good programme covers. A **control** is a specific safeguard, such as "require MFA for remote access". Frameworks group controls so nothing important is forgotten.
- Frameworks differ in purpose. Some are **voluntary guidance** (NIST CSF, CIS Controls). Some are **certifiable standards** that an independent auditor can assess (ISO/IEC 27001). Some are **legal or contractual requirements** (for example PCI DSS for card payments, HIPAA for US health data, and the GDPR for personal data of people in the EU).
- Be careful with the word **compliance**. Meeting a framework's checklist shows you did certain things at a point in time. It does not guarantee you are secure. A compliant organisation can still be breached.
- A **risk-based approach** matches controls to what you actually have to lose. A 50-person firm and a bank should not run identical programmes.
- **Governance** is how an organisation sets direction and holds people accountable: who owns security, who approves policies, who reports to leadership.
- **Gap analysis** compares what you do today with what a framework asks for, and produces a prioritised list of what is missing.
- Frameworks are also a hiring signal. Job advertisements often mention NIST, CIS or ISO 27001, and the CompTIA Security+ exam objectives cover frameworks, governance and compliance.

### In practice
- When a manager asks "are we secure?", a framework lets you answer with specifics: "We meet these ten safeguards, we are missing these four, and here is the order we propose."
- When a customer sends a security questionnaire, the answers usually map to a framework. Knowing the common ones lets you answer faster and more honestly.
- To compare two frameworks for a small company, ask: how big is it, how much effort does it take to adopt, does a customer or regulator require it, and does it come with a certificate anyone will accept?

### Common mistakes
- Treating a framework as a purchase to tick off instead of a continuing programme.
- Adopting the most demanding framework when the organisation has no security staff to run it.
- Confusing compliance with security, and stopping work once the audit passes.
- Choosing a framework without asking which one customers or regulators actually require.

### Key terms
- **Framework**: a structured set of security practices.
- **Control**: a specific safeguard that reduces risk.
- **Compliance**: meeting the requirements of a law, standard or contract.
- **Governance**: setting direction and accountability for security.
- **Gap analysis**: comparing current practice with a target.

## Lesson 2: The NIST Cybersecurity Framework

The NIST Cybersecurity Framework (CSF) is a free, widely used way to describe and improve a security programme. Version 2.0 was published by the US National Institute of Standards and Technology (NIST) in February 2024.

### Key ideas
- CSF 2.0 organises outcomes into six **Functions**: **Govern**, **Identify**, **Protect**, **Detect**, **Respond** and **Recover**. Govern was added in 2.0 and covers strategy, roles, policy and oversight. Identify to Recover are the lifecycle of finding assets and risks, protecting them, spotting problems, handling them and getting back to normal.
- Each Function is divided into **Categories** and **Subcategories**, which are outcomes written as statements, such as "Assets are inventoried". The CSF says what to achieve, not exactly how, so it fits any size of organisation.
- **Profiles** describe where you are (**Current Profile**) and where you want to be (**Target Profile**). The difference between them is your gap analysis.
- **Tiers** describe how rigorously an organisation manages cyber risk, from Tier 1 (Partial) to Tier 4 (Adaptive). Tiers are not maturity grades to chase for their own sake.
- CSF 2.0 is written for all organisations, not only critical infrastructure. NIST publishes quick-start guides, including one for small businesses.
- NIST has many related publications. SP 800-53 is a detailed catalogue of security and privacy controls, SP 800-61 covers incident handling and SP 800-63 covers digital identity. The CSF links to these.

### In practice
- Map your existing work to the six Functions. Backups and tested restores are **Recover**. Log monitoring is **Detect**. An asset inventory is **Identify**. This often shows that an organisation is strong in Protect and weak in Detect and Respond.
- To use the CSF for a small firm: write a Current Profile in plain language, pick a Target Profile of a few outcomes per Function, and turn each gap into a task with an owner and a date.
- Use the NIST CSF website, which has the full Core as a downloadable spreadsheet, as your working reference.

### Common mistakes
- Believing the CSF is a certification. NIST does not certify anyone against it, and "CSF compliant" has no official meaning.
- Reading the Functions as a one-time sequence. They run in parallel and repeat.
- Skipping Govern because it feels like paperwork. Without an owner and a policy, the technical work stalls.

### Key terms
- **Function**: one of the six top-level groups in CSF 2.0.
- **Profile**: a description of current or target outcomes.
- **Tier**: how rigorous and well integrated risk management is.
- **Subcategory**: a single outcome statement within a Category.

## Lesson 3: CIS Critical Security Controls

The CIS Critical Security Controls are a short, prioritised list of defensive actions from the Center for Internet Security. They are popular because they are practical, ordered and tied to real attack patterns.

### Key ideas
- Version 8 (updated to v8.1 in 2024) has **18 Controls**, each broken into **Safeguards** (the specific actions). Examples: Control 1 is inventory and control of enterprise assets, Control 2 is inventory and control of software assets, Control 3 is data protection, Control 4 is secure configuration, Control 5 is account management and Control 6 is access control management. Later controls cover vulnerability management, audit log management, email and web browser protections, malware defences, data recovery, network infrastructure management, security awareness training and incident response.
- **Implementation Groups (IGs)** match effort to size. **IG1** is "essential cyber hygiene", the baseline for small organisations with limited security staff. **IG2** adds safeguards for organisations with more complex environments, and **IG3** adds the rest for organisations facing sophisticated attackers. Each group includes the one before it.
- The order matters: you cannot protect assets you do not know you have, so inventories come first.
- CIS also publishes **CIS Benchmarks**, detailed, consensus-based configuration guides for operating systems, cloud services, browsers and other software. They are the practical way to meet the secure configuration control.
- CIS Controls map to other frameworks, including NIST CSF, which helps when you must report against more than one.

### In practice
- Start with IG1. For a small company, the first wins are an asset list, a software list, MFA on important accounts, automatic updates, backups that are tested, and a way to remove access when someone leaves.
- Use a Benchmark to harden a server and keep a record of each setting you changed and why. Not every recommendation suits every environment, so document exceptions.
- Self-assess by marking each IG1 safeguard as done, partly done or not done, and report the percentage to management as a simple progress measure.

### Common mistakes
- Jumping to advanced controls such as threat hunting before the inventory and patching basics exist.
- Applying a Benchmark in full without testing and breaking an application.
- Counting a safeguard as done because a tool is installed, when it is not configured or monitored.

### Key terms
- **Safeguard**: a specific action within a CIS Control.
- **Implementation Group (IG)**: a tier of safeguards sized to organisation type.
- **CIS Benchmark**: a configuration guide for a particular product.
- **Cyber hygiene**: the basic habits that prevent most common attacks.

## Lesson 4: ISO/IEC 27001 and certifications

ISO/IEC 27001 is the international standard for an **information security management system (ISMS)**. Unlike the NIST CSF or CIS Controls, an organisation can be formally audited and certified against it, which customers often ask for.

### Key ideas
- An **ISMS** is the set of policies, processes and responsibilities an organisation uses to manage information security as an ongoing system. The standard is built on **plan, do, check, act** improvement.
- The standard's main clauses require things like defining scope, getting leadership commitment, performing **risk assessment** and **risk treatment**, setting objectives, running internal audits and holding management reviews.
- **Annex A** lists reference controls. The 2022 edition has 93 controls in four themes: organisational, people, physical and technological. The organisation records which controls apply, and why, in a **Statement of Applicability**.
- **Certification** is done by an independent, accredited **certification body**. It involves an audit of documents and of practice. A certificate is valid for three years, with surveillance audits in between. A related standard, ISO/IEC 27002, gives guidance on implementing the controls.
- **SOC 2** is a different thing: an attestation report by an independent auditor against criteria set by the AICPA, widely requested from software and cloud providers in North America. It is a report, not a certificate. PCI DSS is a contractual standard for organisations that handle payment card data.
- Certifications also exist for people. Common entry points are CompTIA Security+, then CySA+ for analysts, and (ISC)² SSCP and CISSP for later in a career. Auditing roles use ISO 27001 Lead Auditor courses. Employers value hands-on skill as well as the certificate.

### In practice
- A customer asks "Are you ISO 27001 certified?" Find out precisely: is it the whole company or one site, and which version of the standard does the certificate cover? The certificate states a **scope**.
- To prepare for an audit, gather evidence: policies, access review records, training logs, risk register and incident records. Auditors sample these.
- For a firm of 50 people, a full certification may cost time and money it cannot yet afford. Following the CIS IG1 safeguards first and aiming for ISO 27001 later is a reasonable path.

### Common mistakes
- Writing policies only to pass the audit, then not following them.
- Setting a very narrow scope to make certification easy, which makes the certificate meaningless to customers.
- Mixing up ISO 27001 (certifiable requirements) with ISO 27002 (guidance that you cannot certify against).
- Saying a SOC 2 report is a certification.

### Key terms
- **ISMS**: an organisation's system for managing information security.
- **Statement of Applicability**: the list of controls chosen and why.
- **Certification body**: an accredited organisation that audits and certifies.
- **Attestation**: an auditor's written opinion on controls, such as a SOC 2 report.
- **Scope**: the parts of the organisation a certificate covers.

## Lesson 5: Policies, standards and procedures

Frameworks tell you what to cover. Policies, standards and procedures write down what your own organisation will do, so people know what is expected and auditors can check it.

{{visual:framework-to-evidence}}

The diagram follows one requirement from a framework down to a policy, a standard and a procedure, then back up as evidence. The old server shows what a gap looks like.

### Key ideas
- A **policy** is a short, high-level statement of rules and intent, approved by senior management. Example: "All remote access requires multi-factor authentication."
- A **standard** sets specific, mandatory requirements that support a policy. Example: "MFA must use an authenticator app or security key, not SMS."
- A **procedure** gives the step-by-step instructions for a task, such as how the help desk verifies a caller before resetting a password.
- A **guideline** is advice that is recommended but not mandatory.
- Policies change rarely, standards sometimes, procedures often. Keeping them separate means a tool change does not require leadership to re-approve a policy.
- Typical policies in a first programme: **acceptable use**, **access control and passwords**, **information classification and handling**, **incident response**, **backup and recovery**, **patch and vulnerability management**, **remote work**, and **third-party and supplier security**. Many organisations also write a **data retention** and a **bring your own device (BYOD)** policy.
- A good policy names an **owner**, applies to a clear **scope**, has a **review date** and explains how to get an **exception**.
- Policies must be **read and acknowledged** by staff, backed by awareness training, and **enforced**. A policy nobody follows is a liability in an audit or a legal case.
- Compare the **risk register**, a list of identified risks with an owner, a rating and a treatment, with the policies. Policies exist largely to control those risks.

### In practice
- Write a policy in plain language on one or two pages. Use "must" for requirements and avoid vague words such as "appropriate" unless you define them.
- Keep a document list with version numbers, owner, approval date and next review date. Auditors ask for this first.
- For a 50-person firm with no programme, a sensible first five are acceptable use, access control and passwords, incident response, backup and recovery, and patching. They cover the most common causes of loss and are quick to enforce. Add the rest as the organisation grows.

### Common mistakes
- Copying a template without adjusting it, so the policy describes controls the company does not have.
- Writing policies so long and technical that nobody reads them.
- Having no named owner, so reviews never happen.
- Writing a rule you cannot enforce or monitor.

### Key terms
- **Policy**: a management-approved statement of rules and intent.
- **Standard**: specific mandatory requirements supporting a policy.
- **Procedure**: step-by-step instructions for a task.
- **Acceptable use policy (AUP)**: rules for how staff may use company systems.
- **Risk register**: a list of risks with owners, ratings and treatments.
