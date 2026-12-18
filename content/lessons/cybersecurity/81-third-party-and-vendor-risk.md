# Module 81: Third-Party and Vendor Risk

Almost every organisation relies on suppliers: a payroll provider, a cloud platform, a managed IT firm, a software library. Each one holds some of your data or has some access to your systems, so each one extends your attack surface. This module covers why vendors matter to security, how to assess them with questionnaires and evidence, which contract clauses protect you, how to limit what a vendor can reach, and how to monitor and end the relationship safely. It builds on risk assessment (module 78), compliance (module 79), privileged access (module 57) and the supply chain (module 54). Examples use invented company names.

## Lesson 1: Why vendors are part of your attack surface

You can run a tidy network and still be breached through a supplier. Vendor risk management exists to see and reduce that exposure.

### Key ideas
- A **third party** is any outside organisation you depend on: software-as-a-service (SaaS) providers, cloud hosts, payment processors, managed service providers (MSPs), consultants, contractors, and open-source or commercial software you build on.
- Vendors create risk in three main ways: they **hold your data** (a breach at the vendor is a breach of your data), they **have access to your systems** (their credentials or remote tools become an attack path), and they **provide a service you depend on** (their outage becomes yours).
- Attackers target suppliers because one compromise can reach many customers. Real incidents include the 2013 breach of a US retailer through a heating and air-conditioning contractor's credentials, and the 2020 compromise of a network monitoring vendor's software update. You do not need the details to see the pattern: trust in a supplier is trust you inherit.
- **Supply chain risk** is the wider term, covering software dependencies (module 54), hardware and service providers. Third-party risk management (TPRM) is the process of managing it.
- You remain accountable. Under data protection laws such as the GDPR, the organisation that controls the data is usually still responsible for protecting it when a processor handles it on its behalf.
- Not every vendor deserves the same effort. Group vendors by what they touch: the data they hold (public to highly sensitive), the access they have (none to administrator), and how critical the service is (can we operate without it?). Higher tiers get deeper assessment.
- Keep a **vendor inventory**: who they are, what service they provide, what data and access they have, who owns the relationship, and when the contract ends. Shadow IT, where a team signs up for a tool without telling security, is a common gap.
- NIST SP 800-161 (cybersecurity supply chain risk management) and ISO/IEC 27036 are the reference frameworks; neither is needed to start.

### In practice
- Ask three questions about every vendor: What data do they hold? What can they reach? What happens to us if they are down for a week?
- Use the answers to place each vendor in a tier, for example critical, important or low.

### Common mistakes
- Assuming a big, well-known vendor is automatically secure.
- Keeping no list of vendors, so nobody knows who has access.
- Assessing every vendor the same way, which wastes time on low-risk ones and gives too little to the critical ones.
- Forgetting vendors that need no contract, such as free tools staff sign up for.

### Key terms
- **Third-party risk management (TPRM)**: the process of identifying, assessing and controlling risk from suppliers.
- **Supply chain risk**: risk that arises from the products and services you depend on.
- **Managed service provider (MSP)**: a company that runs part of your IT for you, often with broad access.
- **Vendor inventory**: the list of suppliers, with what they hold and reach.
- **Shadow IT**: services used without security or IT approval.

## Lesson 2: Security questionnaires and evidence

Before you sign, ask the vendor how they protect your data, and ask for proof. Answers alone are only claims.

### Key ideas
- A **security questionnaire** is a structured list of questions about a vendor's controls. Common standard formats include the **SIG** (Standardized Information Gathering) questionnaire, the **CAIQ** (Consensus Assessments Initiative Questionnaire) from the Cloud Security Alliance, and vendor-neutral lists you write yourself. Keep your own questionnaire short for low-risk vendors and longer for critical ones.
- Typical topics: governance and policies, access control and MFA, encryption in transit and at rest (module 60), logging and monitoring, vulnerability and patch management, incident response and breach notification, backups and recovery (modules 65 and 75), staff screening and training, subcontractors, data location and deletion.
- **Evidence** turns claims into facts. Useful evidence includes:
  - **SOC 2 Type II report**: an independent auditor's report on controls over a period (usually 6 to 12 months). Type I covers a single point in time and is weaker. Read the scope, the period and the "exceptions" noted.
  - **ISO/IEC 27001 certificate**: shows an information security management system was audited. Check the scope statement and the Statement of Applicability, because a certificate can cover one site or one product only.
  - **Penetration test summary** from an independent firm, with findings fixed or tracked.
  - Policies, an architecture or data flow description, and a recent business continuity test.
- **Read the report, do not just file it.** Check whether the system you will use is in scope, whether the report is recent (within about 12 months), and whether the auditor listed exceptions or qualified opinions. Look at the **complementary user entity controls** (also called user controls): these are things the report expects you to do, such as managing your own user accounts.
- **Score and decide.** Rate the answers against your requirements, list gaps, and decide: approve, approve with conditions (for example "enable MFA for admins before launch", "fix this finding within 90 days"), or reject. Record the decision and the reasons.
- **Be proportionate and be honest.** Do not ask for secrets such as the vendor's internal network diagrams. A vendor may decline some requests; ask for an alternative piece of evidence or accept a documented risk with sign-off.
- **Questionnaires are point-in-time.** Repeat them when the contract renews, when the service changes, or after an incident at the vendor.

### In practice
For a payroll vendor that will hold names, addresses, bank details and national identifiers, a sensible short list is: Do you have a current SOC 2 Type II or ISO 27001 certificate covering the payroll service? Is MFA enforced for all staff and for our users? Is our data encrypted in transit and at rest, and who holds the keys? Where is our data stored, and who are your subprocessors? How quickly will you tell us about a breach? How do we get our data back and how do you delete it afterwards?

### Common mistakes
- Accepting "yes" answers without evidence.
- Filing a SOC 2 report without checking that the right service and period are in scope.
- Sending a 400-question spreadsheet to a small vendor of a low-risk tool.
- Treating a certificate as a guarantee. It shows a process was audited, not that nothing can go wrong.
- Never following up on conditions set at approval.

### Key terms
- **Security questionnaire**: a list of questions about a vendor's security controls.
- **SOC 2 Type II**: an independent report on the operation of controls over a period of time.
- **ISO/IEC 27001**: the international standard for an information security management system.
- **Subprocessor**: a supplier your vendor uses to process your data.
- **Complementary user entity controls**: controls a report expects the customer to operate.

## Lesson 3: Contract clauses that matter

The contract is where security requirements become obligations. Security staff do not draft contracts, but they must tell legal and procurement what to ask for. Seek legal advice for final wording.

### Key ideas
- **Data protection terms.** If the vendor processes personal data for you, laws such as the GDPR require a written **data processing agreement (DPA)**. It sets what the vendor may do with the data, that staff are bound by confidentiality, security measures, subprocessor rules and help with data subject requests.
- **Security requirements.** State minimum controls in a security schedule: MFA, encryption, patching timelines, logging, background checks. Reference a recognised standard instead of describing everything from scratch.
- **Breach notification.** Require the vendor to tell you about a security incident affecting your data within a stated time, often 24 to 72 hours from discovery, with the facts you need for your own legal duties. Your own notification deadlines can be as short as 72 hours (for example under the GDPR), so the vendor's clock must be shorter than yours.
- **Right to audit and evidence.** Reserve the right to receive fresh reports each year and, for critical vendors, to audit or have a third party audit, with reasonable notice.
- **Subcontractors.** Require notice of, and approval for, new subprocessors, and flow the same obligations down to them.
- **Data location and return.** Say where data may be stored, how you export it, and that it will be securely deleted at the end, with written confirmation.
- **Incident cooperation.** Require the vendor to help with investigations: log access, forensic support and timelines (module 69).
- **Availability and recovery.** Service level agreements (SLAs) for uptime, plus recovery time and recovery point commitments that match your own (module 75).
- **Liability and insurance.** Liability caps and cyber insurance requirements are legal and commercial matters. Raise concerns, then let legal and the business decide.
- **Termination.** Include exit support, data return, and removal of access on termination.

### In practice
- Write a one-page "security requirements for vendors" list that procurement can attach to any contract, with a tier column: required for all, required for critical.
- Ask legal to confirm which clauses apply to your jurisdiction and your industry (for example finance or health).

### Common mistakes
- Signing before security has seen the contract.
- Vague wording such as "industry-standard security" with no measurable requirement.
- Breach notification clauses with no deadline.
- No clear exit plan, so data is stuck or never deleted.
- Treating the contract as the control. A clause is a remedy, not a defence: you still need technical limits (lesson 4).

### Key terms
- **Data processing agreement (DPA)**: a contract setting how a vendor handles personal data on your behalf.
- **Service level agreement (SLA)**: a contract section promising a measured level of service.
- **Right to audit**: your contractual ability to verify the vendor's controls.
- **Breach notification clause**: the vendor's obligation and deadline to tell you about incidents.

## Lesson 4: Limiting vendor access

The safest vendor is one that can reach as little as possible. Design access so that a vendor's compromise does not become yours.

### Key ideas
- **Least privilege** (module 57) applies to suppliers. Give the vendor access to the specific systems and data they need, for the time they need it, and nothing else.
- **Named, individual accounts.** Each vendor person gets their own account, ideally federated through your identity provider so you can disable them centrally. Avoid shared accounts and shared passwords.
- **MFA on every vendor login.** Vendor remote access without MFA is a common route in for attackers.
- **Time-limited, approved access.** Use just-in-time access and session recording from a privileged access management tool where possible. For occasional support, enable the account only for the support window.
- **Broker the access.** Rather than a standing VPN to your whole network, give vendors access through a jump host or remote support tool that limits them to specific systems and logs every session (module 23).
- **Segment the network.** Place vendor-managed systems and vendor connections in their own zone, with firewall rules allowing only the required traffic (module 22).
- **Protect the data.** Share the minimum data needed, mask or pseudonymise it where you can, and avoid sending data by email. Review which API keys, service accounts and tokens the vendor holds, store secrets in a vault (module 54), and rotate them.
- **Cloud and SaaS integrations.** Review the permissions you grant when connecting a SaaS app to your directory or mailbox. A broad OAuth grant can let the vendor read all mail or files. Grant the narrowest scope and review it regularly (module 62).
- **Log and watch vendor activity.** Send vendor logins and admin actions to your SIEM (module 34) with alerts for unusual hours, new locations or access to systems outside their scope.
- **Hold the vendor to their own hygiene.** Ask that staff with access to your data use managed, patched devices and that departing staff lose access quickly.

### In practice
For a managed IT provider, a reasonable pattern is: individual accounts in your identity provider with MFA, access to a tiered administration group (not Domain Admin), approval for elevated rights, session recording on the jump host, and an alert for any vendor login outside agreed hours.

### Common mistakes
- A single shared "vendor" account that nobody can attribute.
- Permanent, always-on VPN access with no source restrictions.
- Forgetting service accounts and API keys that keep working after the project ends.
- Granting SaaS apps "full access" during setup and never reducing it.
- Not logging vendor activity, so an incident cannot be investigated.

### Key terms
- **Least privilege**: giving only the access needed for the task.
- **Just-in-time access**: granting elevated access only for a short, approved window.
- **Jump host**: a hardened system through which remote administration is routed and logged.
- **Network segmentation**: splitting a network into zones with controlled traffic between them.
- **OAuth scope**: the set of permissions a connected app is allowed.

## Lesson 5: Monitoring and offboarding vendors

The relationship does not end at signature. Risk changes while the contract runs, and it must be closed cleanly at the end.

### Key ideas
- **Ongoing monitoring.** Review critical vendors at least yearly, and when something changes: a new service, an acquisition, a new subprocessor, a security incident at the vendor or a failed audit. Refresh the evidence (new SOC 2 report, current certificate) and check that conditions you set at approval were met.
- **Watch the news.** Subscribe to the vendor's status and security advisory pages. Set up alerts for public breach reports and for vulnerabilities in the vendor's products that you run (module 47). Security rating services give an outside-in score, but treat them as a prompt for questions, not a verdict.
- **Track performance.** Compare service levels, incidents and response times with the SLA. Keep notes for the renewal discussion.
- **Have an incident plan that includes the vendor.** Know who to call at the vendor, how they will contact you and what you will do if they say they have been breached: rotate keys and passwords, review their access logs, limit access, and decide on your own notifications (modules 66 and 67).
- **Plan for failure.** For a critical service, know your fallback: a second supplier, a manual workaround or exported data (module 75).
- **Offboarding checklist.** When a contract ends or a vendor is replaced:
  1. Disable or delete every vendor account, federation link and SSO app registration.
  2. Revoke API keys, tokens, certificates, VPN and remote-tool access, and OAuth consents. Rotate any shared secret they ever knew.
  3. Remove firewall rules, allow lists and network connections.
  4. Export your data in a usable form, then require secure deletion by the vendor and written confirmation, including backups within an agreed period.
  5. Recover hardware and any badges or tokens.
  6. Update the vendor inventory, close the risk register entries and record lessons learned.
- **Offboarding people too.** When an individual vendor employee leaves the vendor or the project, their access must end the same day. Ask the vendor to notify you.
- **Do not forget retention.** Some records must be kept for legal reasons. Agree which, for how long and where.

### In practice
- Put a review date and an offboarding checklist in the vendor inventory when you add each vendor.
- After the contract ends, wait a short period and then check logs and directories for any account or key you missed.

### Common mistakes
- Assessing once, at purchase, and never again.
- Switching off the invoice but leaving accounts, tokens and firewall rules active.
- Accepting "we deleted your data" with no confirmation.
- No plan for what to do if the vendor is breached.
- Failing to rotate secrets the vendor knew.

### Key terms
- **Continuous monitoring**: tracking a vendor's risk through the contract.
- **Offboarding**: removing a vendor's access and recovering your data at the end.
- **Attestation of deletion**: written confirmation that data has been destroyed.
- **Exit plan**: the steps and fallback for leaving a vendor.
