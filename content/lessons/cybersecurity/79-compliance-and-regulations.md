# Module 79: Compliance and Regulations

Sooner or later a customer, a regulator or an auditor asks, "Can you prove you protect this data?" Compliance is the work of answering that question with evidence. This module covers why compliance exists, the privacy law GDPR, the industry standards PCI DSS and HIPAA, the SOC 2 report customers ask for, and how to collect audit evidence. It is general education, not legal advice: for a real decision, ask your legal or compliance team. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24).

## Lesson 1: Why compliance exists and what it is not

Compliance means meeting the requirements set by a law, a regulator, an industry body or a contract, and being able to show that you do. The requirements exist because organisations hold other people's data and money, and the people affected cannot inspect the controls themselves.

### Key ideas
- Requirements come from three places: **laws and regulations** (GDPR, HIPAA), **industry standards enforced by contract** (PCI DSS, set by the card brands and applied through your bank) and **voluntary frameworks or attestations** that customers ask for (SOC 2, ISO/IEC 27001).
- A **control** is a safeguard (for example, multi-factor authentication). A **policy** says what must happen. **Evidence** shows that it did happen. An auditor needs all three.
- **Scope** is the part of the organisation the requirement covers. Narrowing scope (for example, keeping card data on a few isolated systems) reduces cost and risk.
- Audits can be **internal** (your own team), **second-party** (a customer audits you) or **third-party** (an independent assessor). Governance, risk and compliance (**GRC**) is the field that coordinates this work.
- Compliance is not the same as security. A framework sets a minimum baseline at a point in time. An organisation can pass an audit and still be breached, and a well-defended one can fail an audit because it kept no records.

### In practice
- Start by asking which requirements actually apply: where your customers live, what data you hold, whether you take card payments, and what your contracts say.
- Write the answer as a short table: requirement, why it applies, owner, next audit date.
- Treat the audit as a by-product of daily work. If tickets, access reviews and backup tests are already recorded, evidence is a search, not a scramble.

### Common mistakes
- Believing "we are compliant" means "we are secure", and stopping improving.
- Preparing only in the weeks before an audit, so evidence is rebuilt from memory.
- Applying a framework to the whole company when only a small part is in scope.

### Key terms
- **Compliance**: meeting external requirements and being able to prove it.
- **Control**: a safeguard that reduces risk.
- **Scope**: the systems, people and processes an audit covers.
- **GRC**: governance, risk and compliance.

## Lesson 2: Privacy law and GDPR basics

The **General Data Protection Regulation (GDPR)**, Regulation (EU) 2016/679, applies from 25 May 2018. It covers personal data of people in the EU, and the UK has its own equivalent in UK GDPR and the Data Protection Act 2018. It can apply to organisations outside Europe that offer services to, or monitor, people there.

### Key ideas
- **Personal data** is any information relating to an identifiable person: a name, an email address, an online identifier, a location. Some categories (health, biometric, political opinions) get extra protection.
- The **controller** decides why and how data is processed. The **processor** handles it on the controller's behalf under a contract.
- Article 5 sets the principles: lawfulness, fairness and transparency; purpose limitation; data minimisation; accuracy; storage limitation; integrity and confidentiality; and accountability. Security belongs to "integrity and confidentiality": appropriate technical and organisational measures such as encryption and access control.
- Processing needs one of six **lawful bases**, such as consent, contract or legitimate interests.
- People have rights, including access, correction, erasure, restriction, portability and objection. The organisation must be able to find a person's data to honour them.
- A personal data **breach** must be reported to the supervisory authority within **72 hours** of becoming aware of it, unless it is unlikely to result in a risk to people (Article 33). If the risk is high, the affected people must also be told without undue delay (Article 34).
- The most serious infringements can bring fines of up to 20 million euros or 4% of worldwide annual turnover, whichever is higher.

### In practice
- Keep a **record of processing**: what personal data you hold, why, where it is stored and who can see it. You cannot protect or delete what you have not mapped.
- Set a retention period for each data set and delete on schedule.
- Add the 72-hour clock to your incident response plan (module 66). The clock starts when you become aware of the breach, so record that time:

```text
Incident IR-2041  personal data exposed on a misconfigured storage bucket
Aware at:         2026-03-02 09:15 UTC
Notify DPA by:    2026-03-05 09:15 UTC (72 hours)
```

- A **data protection impact assessment (DPIA)** is required before processing that is likely to be high risk, such as large-scale monitoring.

### Common mistakes
- Thinking GDPR is only about consent, and ignoring security, retention and breach reporting.
- Starting the 72-hour clock at the end of the investigation instead of when the organisation became aware.
- Not knowing where personal data lives, so access and erasure requests cannot be met.

### Key terms
- **Personal data**: information relating to an identifiable person.
- **Controller / processor**: who decides the purpose of processing, and who processes for them.
- **DPIA**: an assessment of privacy risk before high-risk processing.
- **Supervisory authority**: the national regulator that receives breach reports and enforces the law.

## Lesson 3: Industry standards: PCI DSS and HIPAA

Some sectors have their own rules. **PCI DSS** protects payment card data. **HIPAA** protects health information in the United States.

### Key ideas
- **PCI DSS** (Payment Card Industry Data Security Standard) applies to any organisation that stores, processes or transmits cardholder data. It is not a law: the card brands require it, and your acquiring bank enforces it through contracts and fees. The current version is 4.0.1.
- It has **12 requirements** in six goals. In short: network security controls; secure configurations; protect stored account data; encrypt card data over open networks; anti-malware; secure software; need-to-know access; identify and authenticate users; physical security; log and monitor; regular testing; and security policies.
- Never store **sensitive authentication data** (the card security code, full magnetic stripe data or PIN) after authorisation. The card number (PAN) must be unreadable wherever it is stored, for example by strong encryption or tokenisation.
- How you prove compliance depends on volume: a **Self-Assessment Questionnaire (SAQ)** for smaller merchants, or a **Report on Compliance (ROC)** by a Qualified Security Assessor (QSA) for larger ones.
- **HIPAA** applies to **covered entities** (healthcare providers, health plans, clearinghouses) and their **business associates**. The **Security Rule** requires administrative, physical and technical safeguards for electronic protected health information (ePHI), including risk analysis, access control, audit controls and transmission security. The **Breach Notification Rule** requires notifying affected individuals without unreasonable delay and no later than 60 days after discovery.
- A business associate handling ePHI needs a signed **business associate agreement**.

### In practice
- Reduce PCI scope: use a hosted payment page or tokenisation from the payment provider so card numbers never touch your servers, and place any systems that do handle card data on a segmented network (module 22).
- Map your existing controls to requirements in a table:

```text
PCI DSS req.  Control in place                         Evidence
1             Firewall rule review, quarterly          Ticket FW-118, export dated 2026-01-10
8             MFA on all admin access to card systems  Identity provider policy screenshot
10            Logs sent to SIEM, kept 12 months        SIEM retention setting, sample query
```

- For HIPAA, run and document a risk analysis (module 78) and keep it current.

### Common mistakes
- Assuming PCI DSS only matters for large retailers. Any merchant that takes cards is in scope.
- Keeping card data "just in case", which widens scope and breach impact.
- Treating HIPAA as only a privacy form to sign, and missing the technical safeguards.

### Key terms
- **PAN**: the primary account number printed on a payment card.
- **QSA**: a Qualified Security Assessor, certified by the PCI Security Standards Council.
- **ePHI**: electronic protected health information.
- **Business associate**: a vendor that handles health data for a covered entity.

## Lesson 4: SOC 2 and customer assurance

Business customers often ask a supplier for a **SOC 2 report** before they trust it with data. It is a customer-assurance document, not a law.

### Key ideas
- SOC 2 comes from the AICPA (the American Institute of Certified Public Accountants). An independent CPA firm examines your controls and issues a **report**. It is an attestation, not a certification.
- It is built on the **Trust Services Criteria**: **security** (always included), plus optionally **availability**, **processing integrity**, **confidentiality** and **privacy**. You and your customers choose which to include.
- **Type 1** describes whether controls are suitably designed at a single date. **Type 2** also tests whether they worked over a period, commonly three to twelve months. Customers usually want Type 2.
- You write a **system description** and define your own controls, then the auditor tests them. Typical controls: access reviews, change management, vulnerability management, incident response, vendor management, backup tests and security training.
- The report may contain **exceptions**, where a control did not operate as stated. Customers read these closely.
- **ISO/IEC 27001** is a different route: a certification of an information security management system (ISMS) by an accredited body. Many organisations hold both.

### In practice
- Answer a customer questionnaire from your control list, not from memory, and share the report only under a non-disclosure agreement.
- Choose a control cadence you can sustain. A control that says "reviewed monthly" must be reviewed every month, with a record:

```text
Control CC6.2   Quarterly user access review
Population:     all accounts in the customer billing system (84 users)
Performed by:   IT manager, reviewed with each department head
Evidence:       signed review spreadsheet, removal tickets for 3 leavers
```

- Run a **readiness assessment** before the real audit to find gaps while there is still time to fix them.

### Common mistakes
- Writing controls that are more ambitious than what the team really does, then failing the test.
- Treating SOC 2 as a one-off project instead of a continuous programme.
- Calling a SOC 2 report a "certification", or assuming it covers all of your systems when it covers only the described scope.

### Key terms
- **Attestation**: an independent professional's opinion on your controls.
- **Trust Services Criteria**: the categories SOC 2 tests (security, availability, processing integrity, confidentiality, privacy).
- **Type 1 / Type 2**: design at a date, versus operating effectiveness over a period.
- **Exception**: a test result where a control did not work as described.

## Lesson 5: Collecting audit evidence

An auditor cannot take your word for it. Evidence is the proof that a control exists and, for ongoing audits, that it operated throughout the period.

### Key ideas
- Evidence takes several forms: **documents** (policies, procedures), **configuration** (settings, exports), **records** (tickets, approvals, training completion), **logs** and **observation** (an auditor watches a process).
- Good evidence is **relevant** to the control, **complete**, **dated**, shows the **source system** and is hard to alter. A screenshot with no date or account name is weak; a system export with a timestamp is stronger.
- For recurring controls, auditors test a **sample** from the **population**, for example 25 of 300 change tickets. Be ready to produce the full list the sample is drawn from.
- A **provided-by-client (PBC) list** or evidence request list is the auditor's checklist of what to supply, and by when.
- A **gap** is a requirement with no control, a control with no evidence, or a control that failed. Rank gaps by risk and effort, assign an owner and a date, and track them to closure. A **compensating control** can meet the intent of a requirement when the stated control is not feasible, if the assessor agrees.

### In practice
- Keep one evidence folder per control with consistent names, for example `CC6.2-access-review-2026-Q1.pdf`, and never edit evidence after the fact.
- Pull evidence from systems, not people. Export an access list from the directory rather than retyping it:

```powershell
Get-ADGroupMember -Identity "Domain Admins" |
    Select-Object Name, SamAccountName |
    Export-Csv -Path .\domain-admins-2026-03-02.csv -NoTypeInformation
```

- Record the date, who ran it and where the file came from. Start an audit log of gaps:

```text
Gap  Requirement           Finding                          Risk   Owner     Due
G1   MFA for admin access  Not enforced on 2 legacy admins  High   IT lead   2026-04-15
G2   Log retention         Logs kept 90 days, 12 required   Medium SecOps    2026-05-30
G3   Training records      3 new hires not recorded         Low    HR        2026-04-30
```

- Hand the auditor only what they requested, using the agreed secure channel, and keep a copy of what you sent.

### Common mistakes
- Creating evidence after the fact, such as back-dating an approval. This can turn a finding into an integrity problem.
- Collecting screenshots that show no date, system or user.
- Hiding gaps instead of recording them with a remediation plan.

### Key terms
- **Evidence**: proof that a control exists and works.
- **Population / sample**: all items of a kind, and the subset an auditor tests.
- **PBC list**: the evidence request list from the auditor.
- **Compensating control**: an alternative control that meets a requirement's intent.

## Lesson 6: Mapping one control to many frameworks

Most organisations answer to several frameworks at once. Doing the same work separately for each wastes effort, so mature teams build one control set and map it to every requirement it satisfies.

### Key ideas
- A **control** is something you do or enforce, such as "multi-factor authentication is required for all administrator accounts". A **requirement** is what a framework asks for. One control often satisfies requirements in several frameworks at once.
- A **crosswalk** (or control mapping) is a table linking your controls to framework requirements. Published crosswalks exist, but they are guides: you still confirm that your control meets each requirement's intent.
- A **unified control framework** is a single internal control list, written once, that every audit draws from. It removes duplicate evidence requests and conflicting wording.
- Mappings are rarely exact. A control may meet one requirement fully and another only in part. Record the **coverage** (full, partial, none) and note what is missing.
- Scope still differs. PCI DSS applies to the cardholder data environment, HIPAA to systems holding ePHI, and SOC 2 to the system you described. A control may need to run in all three places.
- Some frameworks conflict or add a unique demand, such as a specific log retention period. Where requirements differ, adopt the **strictest** one as your standard if it is practical.

### In practice
A small crosswalk for one control, written with invented references (check the current framework versions for exact requirement numbers):

```text
Control C-07  Quarterly user access review
Owner: IT manager     Evidence: signed review sheet, removal tickets

Framework   Requirement area                    Coverage
SOC 2       Logical access (CC6 criteria)       Full
PCI DSS     Review of user accounts             Full (cardholder systems only)
HIPAA       Information access management      Partial (add ePHI-system list)
GDPR        Security of processing (Art. 32)    Partial (supports, not sufficient alone)
```

Steps for building one:
1. List your controls once, each with an owner and a recurring evidence item.
2. For each framework in scope, walk through its requirements and attach the controls that meet them.
3. Mark gaps: requirements with no control, or only partial coverage, go on the gap log from lesson 5.
4. Store evidence once and reference it from every framework, so one access-review export serves all three audits.

### Common mistakes
- Copying a vendor's crosswalk without checking that your control really meets each requirement.
- Assuming one framework's pass proves another. A SOC 2 report does not make you PCI DSS compliant.
- Forgetting scope: a control that exists in the office network but not in the payment environment satisfies nothing there.
- Letting the mapping go stale when frameworks release new versions or your systems change.

### Key terms
- **Crosswalk**: a table mapping your controls to the requirements of one or more frameworks.
- **Unified control framework**: one internal control set used for all audits.
- **Coverage**: how fully a control meets a requirement (full, partial or none).
- **Scope**: the systems, data and people a framework's requirements apply to.
