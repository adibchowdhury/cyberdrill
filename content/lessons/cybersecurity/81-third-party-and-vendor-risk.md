# Module 81: Third-Party and Vendor Risk

Almost every organisation relies on suppliers: a payroll provider, a cloud platform, a managed IT firm, a software library. Each one holds some of your data or has some access to your systems, so each one extends your attack surface. This module covers why vendors matter to security, how to assess them with questionnaires and evidence, which contract clauses protect you, how to limit what a vendor can reach, and how to monitor and end the relationship safely. It builds on risk assessment (module 78), compliance (module 79), privileged access (module 57) and the supply chain (module 54). Examples use invented company names.

## Lesson 1: Why vendors are part of your attack surface

Suppose Example Corp spends two years hardening its network: multi-factor authentication everywhere, patched servers, tested backups. Then its payroll provider, Northwind Payroll, is breached, and the names, addresses and bank details of every Example Corp employee are stolen. Nothing Example Corp did wrong caused this, and it still has to tell its staff, answer to a regulator and deal with the fraud that follows. This lesson explains why that happens and what third-party risk management is for.

### What counts as a third party

A **third party** is any outside organisation you depend on. The obvious ones are software-as-a-service (SaaS) providers, cloud hosts and payment processors. Less obvious are **managed service providers (MSPs)**, companies that run part of your IT for you and often hold administrator access, along with consultants, contractors, the cleaning company with a key to the office, and the open-source or commercial software you build on. Anything that holds your data, touches your systems or provides a service you cannot do without belongs on the list.

### Three ways a vendor creates risk

Vendors expose you in three distinct ways, and it helps to ask about each separately.

First, they **hold your data**. When Northwind stores your payroll records, a breach at Northwind is a breach of your data, even though you did nothing wrong. Second, they **have access to your systems**. An MSP that logs into your servers with a remote tool has credentials that an attacker can steal, and those credentials then become a path into you. Third, you **depend on their service**. If your cloud host or payment processor has an outage, your own customers cannot buy from you. The three can be combined in a single vendor, and the risk is higher the more of them applies.

### Why attackers choose suppliers

Attackers like suppliers because one success reaches many customers. Breaking into a software vendor and altering its update lets the attacker reach every customer who installs it. Compromising an IT provider's remote tool can reach each client that provider manages. Trust is the weak point: your systems are built to trust the vendor's accounts and updates, so activity that arrives through them looks normal. Publicly reported incidents show the pattern repeatedly, and you do not need the details of any one of them to see that trust in a supplier is trust you inherit. This broader idea is called **supply chain risk**, and it covers software dependencies (module 54), hardware and services. **Third-party risk management (TPRM)** is the process of managing it.

### You stay accountable

Outsourcing the work does not outsource the responsibility. Under data protection laws such as the GDPR, the organisation that decides why and how personal data is used, the controller, remains responsible for protecting it when a processor handles it on its behalf. Customers and regulators will ask what you did to choose and oversee the supplier. "It was their fault" is rarely an adequate answer on its own.

This is why security cares about suppliers even when the contract is signed by procurement. If Northwind leaks payroll data, Example Corp's staff will ask Example Corp what it did to check Northwind, and the honest answer should include a questionnaire, evidence reviewed, a signed agreement and controls on what Northwind could reach. Those are the subjects of the rest of this module.

### Tier your vendors and keep an inventory

You cannot assess every supplier in depth, and you should not try. Group them by what they touch: how sensitive the data is (public to highly confidential), how much access they have (none, limited, administrator) and how critical the service is (could you operate for a week without it?). Vendors that score high on any of these become critical or important and get deeper assessment. A supplier of office plants gets none.

For this you need a **vendor inventory**: a list of who they are, what service they provide, what data and access they have, who in your organisation owns the relationship, and when the contract ends. The common gap is **shadow IT**, where a team signs up for a tool without telling security. Free tools that need no contract are the easiest to miss, and they may still hold customer lists. Check finance records and single-sign-on logs to find services nobody told you about.

Two standards describe supply chain risk management in depth: NIST SP 800-161 and ISO/IEC 27036. You do not need either to start, but they are the references an auditor will expect you to know exist.

### In practice

- Ask three questions about every vendor: What data do they hold? What can they reach? What happens to us if they are down for a week?
- Use the answers to place each vendor in a tier, such as critical, important or low, and write the tier in the inventory.
- Review the accounts payable list once a year and compare it with the inventory. A supplier you pay and have never assessed is a gap.

### Common mistakes

- Assuming a big, well-known vendor is automatically secure.
- Keeping no list of vendors, so nobody knows who has access.
- Assessing every vendor the same way, which wastes time on low-risk ones and gives too little to the critical ones.
- Forgetting vendors that need no contract, such as free tools staff sign up for.

### Key ideas

- A vendor can hold your data, have access to your systems, or provide a service you depend on.
- Attackers target suppliers because one compromise reaches many customers, and trust makes their activity look normal.
- You remain accountable for data you hand to a processor.
- Tier vendors by data, access and criticality, and spend effort in proportion.
- A vendor inventory with an owner and a contract end date is the starting point.

### Key terms

- **Third-party risk management (TPRM)**: the process of identifying, assessing and controlling risk from suppliers.
- **Supply chain risk**: risk that arises from the products and services you depend on.
- **Managed service provider (MSP)**: a company that runs part of your IT for you, often with broad access.
- **Vendor inventory**: the list of suppliers, with what they hold and reach.
- **Shadow IT**: services used without security or IT approval.

## Lesson 2: Security questionnaires and evidence

Before Example Corp signs with Northwind Payroll, someone has to find out how well Northwind protects the data it will hold. The usual method is to ask, and then to ask for proof. This lesson explains how questionnaires work, what evidence to request, how to read it, and how to turn the answers into a decision you can defend.

### What a questionnaire is for

A **security questionnaire** is a structured list of questions about a vendor's controls. You can write your own, or use a standard one. The **SIG** (Standardized Information Gathering) questionnaire is a widely used commercial set, and the **CAIQ** (Consensus Assessments Initiative Questionnaire) from the Cloud Security Alliance is built for cloud services. Many vendors have already filled in a standard one and will send it, which saves both sides time.

Length should match risk. A critical vendor that will hold sensitive data deserves a long questionnaire. A small vendor of a low-risk tool should get a short one of perhaps ten questions. Sending 400 questions to a three-person company wastes time, and you will probably get careless answers.

Typical topics are governance and policies, access control and multi-factor authentication, encryption in transit and at rest (module 60), logging and monitoring, vulnerability and patch management, incident response and breach notification, backups and recovery (modules 65 and 75), staff screening and training, subcontractors, and where data is stored and how it is deleted.

### Claims versus evidence

Answers to a questionnaire are claims. A vendor that writes "yes, we encrypt all data" has told you something, not shown you something. **Evidence** is what turns a claim into a fact. The most useful kinds are independent reports and certificates, and you should know how to read each.

A **SOC 2 Type II report** is written by an independent auditor and describes whether the vendor's controls operated effectively over a period, usually 6 to 12 months. A Type I report covers only a single day and is therefore weaker. An **ISO/IEC 27001 certificate** shows that the vendor's information security management system was audited. Other evidence includes a summary of a recent independent penetration test with findings fixed or tracked, policies, a description of how data flows through the service, and the results of a recent continuity test.

### Reading the report, not filing it

A report in a folder protects nothing. Read it with specific questions. Is the service you will use inside the report's scope? A certificate can cover one site or one product and not the one you are buying. Is the report recent, usually within the last 12 months? Did the auditor note exceptions or a qualified opinion, which means a control did not work as intended? Then look for the **complementary user entity controls**, sometimes called user controls: these are controls the report assumes you operate yourself, such as managing your own user accounts and removing leavers promptly. If you do not do those, the vendor's report does not protect you.

### Deciding

Score the answers against your requirements, list the gaps, and decide one of three ways: approve, approve with conditions, or reject. Conditions should be specific and have a date, for example "enable MFA for all administrators before launch" or "fix the open penetration test finding within 90 days". Record the decision and the reasons, and name who made it. Then follow up. The common failure is a condition that is agreed and never checked.

Be proportionate and honest. Do not ask a vendor for secrets such as detailed internal network diagrams, because that creates risk of its own. Some vendors will decline certain requests. Ask for an alternative piece of evidence, or accept the gap as a documented risk with sign-off from the risk owner (module 78).

Remember that a questionnaire is a snapshot of one day. Repeat it when the contract renews, when the service changes substantially, and after an incident at the vendor.

### A worked example

For Northwind Payroll, which will hold names, addresses, bank details and national identifiers, a short list of questions might be: Do you have a current SOC 2 Type II report or ISO 27001 certificate that covers the payroll service? Is MFA enforced for your staff and for our users? Is our data encrypted in transit and at rest, and who holds the keys? Where is it stored and who are your subprocessors? How soon will you tell us about a breach? How do we get our data back, and how do you delete it afterwards? Each answer links to a risk you care about, which is why the list is short.

### In practice

- Keep a standard short questionnaire for low-risk vendors and a longer one for critical vendors.
- Store the report, the date you reviewed it, the person who reviewed it and any conditions in the vendor inventory.
- Put a calendar reminder for the report's next due date, so renewal is not forgotten.

### Common mistakes

- Accepting "yes" answers without evidence.
- Filing a SOC 2 report without checking that the right service and period are in scope.
- Sending a 400-question spreadsheet to a small vendor of a low-risk tool.
- Treating a certificate as a guarantee. It shows a process was audited, not that nothing can go wrong.
- Never following up on conditions set at approval.

### Key ideas

- A questionnaire collects claims; evidence turns them into facts.
- SOC 2 Type II covers a period, Type I a single point in time, and ISO 27001 certificates have a defined scope.
- Check scope, date, exceptions and the user controls you are expected to operate.
- Decide to approve, approve with conditions, or reject, and record who decided.
- Questionnaires are snapshots and must be repeated.

### Key terms

- **Security questionnaire**: a list of questions about a vendor's security controls.
- **SOC 2 Type II**: an independent report on the operation of controls over a period of time.
- **ISO/IEC 27001**: the international standard for an information security management system.
- **Subprocessor**: a supplier your vendor uses to process your data.
- **Complementary user entity controls**: controls a report expects the customer to operate.

## Lesson 3: Contract clauses that matter

A questionnaire tells you how a vendor behaves today. The contract is what binds them to keep behaving that way and to help you when something goes wrong. Security staff do not draft contracts, but they must tell legal and procurement what to ask for, and they should read the draft before it is signed. This lesson covers the clauses that matter most. Always have a lawyer confirm the final wording, because requirements differ by country and industry.

### Data protection terms

If the vendor processes personal data for you, laws such as the GDPR require a written **data processing agreement (DPA)**. In plain terms it says what the vendor may do with the data, that its staff are bound by confidentiality, which security measures it will keep, how it handles subprocessors, and how it will help you answer requests from the people the data is about. Without a DPA you may be breaking the law even if the vendor is excellent.

### Security requirements

Vague wording such as "industry-standard security" gives you nothing to enforce. Put minimum controls in a security schedule: multi-factor authentication, encryption, patching timelines, logging, staff background checks. Reference a recognised standard such as ISO/IEC 27001 or a SOC 2 report instead of describing every control yourself, and require the vendor to keep it current for the life of the contract.

Be specific about the controls that matter most for the service. If the vendor administers your servers, ask for MFA on every administrator login and a time limit for installing critical security updates, for example within 14 days of release. If it stores your data, ask for encryption and for logging of access to that data, with logs kept for a stated period. Measurable terms can be tested at the next review, and a vendor that cannot meet them tells you something before you sign rather than after a breach.

### Breach notification

The vendor learns of an incident before you do, and your own legal clock may start only when you become aware. Require the vendor to notify you within a stated time, often 24 to 72 hours from discovery, with the facts you need for your own duties. Your own deadline can be as short as 72 hours to a regulator under the GDPR, so the vendor's deadline must be shorter than yours or you will be late through no fault of your own. Also require them to keep you updated and to cooperate in the investigation, including providing logs and forensic support (module 69).

### Audit, subcontractors and data location

The **right to audit** lets you check the vendor's controls. For most vendors this means receiving fresh reports each year. For critical ones it can extend to an audit by you or a third party, with reasonable notice. Subcontractors matter because your data may flow to companies you never chose. Require notice of new subprocessors and, for important ones, your approval, and require that the same obligations pass down to them.

State where data may be stored, because location affects which laws apply to it. Also state how you can export your data and that it will be securely deleted at the end, with written confirmation. Without this, data you cannot retrieve and cannot confirm deleted is a risk for years after the contract.

### Availability, liability and termination

Service level agreements (SLAs) set measurable targets for uptime. Ask also for recovery time and recovery point commitments that match your own continuity plan (module 75). Liability limits and insurance requirements are legal and commercial matters: security's job is to raise the concern, such as a liability cap far below the cost of a breach, and then let legal and the business decide. Finally, the contract should cover how the relationship ends: help moving to a new supplier, return of data, and removal of access.

### A clause is a remedy, not a defence

Contracts give you recourse after something goes wrong. They do not stop it. A vendor that promises encryption and then fails to encrypt has broken the contract, and you still have a breach. So treat contract terms as one layer, and combine them with technical limits on what the vendor can reach, which is the next lesson.

Think of the contract as the answer to a different question from the technical controls. Technical controls ask how to make a failure less likely and less damaging. The contract asks who pays, who helps and who tells whom when a failure happens anyway. You need both, and a strong contract with weak technical limits leaves you with a good claim and a bad day. In the same way, strong technical limits with no contract leave you without the notice, cooperation and data return you will need during and after an incident.

### In practice

- Write a one-page "security requirements for vendors" list that procurement can attach to any contract, with a column showing which items apply to all vendors and which only to critical ones.
- Ask security to see contracts before signature, and agree a deadline so this does not hold up the business.
- Ask legal to confirm which clauses apply in your jurisdiction and industry, for example finance or health.

### Common mistakes

- Signing before security has seen the contract.
- Vague wording such as "industry-standard security" with no measurable requirement.
- Breach notification clauses with no deadline.
- No clear exit plan, so data is stuck or never deleted.
- Treating the contract as the control.

### Key ideas

- Personal data processed by a vendor needs a DPA.
- Security requirements should be specific and measurable, ideally tied to a recognised standard.
- Breach notification deadlines must be shorter than your own legal deadline.
- Audit rights, subprocessor controls, data location and deletion complete the protection.
- Contracts offer remedies, so pair them with technical controls.

### Key terms

- **Data processing agreement (DPA)**: a contract setting how a vendor handles personal data on your behalf.
- **Service level agreement (SLA)**: a contract section promising a measured level of service.
- **Right to audit**: your contractual ability to verify the vendor's controls.
- **Breach notification clause**: the vendor's obligation and deadline to tell you about incidents.

## Lesson 4: Limiting vendor access

A contract cannot stop a stolen vendor password. What does stop it is designing access so that a compromise at the vendor cannot become a compromise of you. The safest vendor is one that can reach as little as possible, for as short a time as possible, with everything they do recorded. This lesson shows how, using Example Corp's managed IT provider, Contoso IT, as the example.

### Give vendors least privilege

Least privilege (module 57) means granting only the access needed for the task. Contoso IT supports the file servers and printers, so its engineers need administrator rights on those servers, not on the domain controllers, the finance system or the whole network. Start by writing down what the vendor must do, then grant exactly that. If a vendor asks for broad "admin everywhere" access for convenience, that is a signal to push back.

Pushing back is normal and professional. Offer an alternative that meets the real need: a narrower group, access to one server, or elevated rights for a limited period. Write the agreed scope in the ticket or contract schedule, so that a year from now someone can check whether the access that exists matches the access that was approved. Access tends to grow over time and almost never shrinks by itself, so record a review date next to the scope.

### Named accounts with strong sign-in

Every vendor engineer should have their own named account, ideally created through your identity provider so you can disable them centrally. Shared accounts and shared passwords make it impossible to say who did what, and they stay valid when someone leaves the vendor. Require multi-factor authentication on every vendor login without exception. Vendor remote access without MFA is one of the most common ways attackers get in, because a stolen password is then enough.

A related point is the vendor's own sign-in. If Contoso IT's engineers share one sign-in on their side, your named account only identifies the company, not the person. Ask how the vendor manages its staff accounts and, where possible, federate: let your identity provider sign them in so that your policies, such as MFA and sign-in location rules, apply and so that disabling one account stops that person at once.

### Make access time-limited and brokered

Standing access that is always on is a standing risk. For occasional support, enable the account only for the agreed window, or use just-in-time access from a privileged access management tool, where an engineer requests elevated rights, an approver grants them for an hour, and the session is recorded. Rather than giving the vendor a standing VPN to your whole network (module 23), route them through a **jump host** or a remote support tool that reaches only named systems and logs every session. Combine this with segmentation (module 22): place vendor-managed systems and vendor connections in their own zone, with firewall rules that allow only the traffic needed.

### Protect data and secrets

Share only the data the vendor needs, and where you can, mask or pseudonymise it so test data does not contain real customers. Avoid sending data by email. Review which API keys, service accounts and tokens the vendor holds. Store secrets in a vault (module 54) and rotate them on a schedule and whenever a vendor person leaves.

SaaS integrations deserve special attention. When you connect an app to your directory or mailbox, you grant it permissions through OAuth, and a broad grant can let the app read all mail or all files. Choose the narrowest scope, and review granted permissions regularly (module 62). Many incidents begin with an app that was given far more access than it needed.

### Watch what vendors do

Send vendor sign-ins and administrative actions to your SIEM (module 34), and alert on unusual events: sign-ins outside the agreed hours, from a new country, or to systems outside the vendor's scope. Without logs you cannot tell a legitimate engineer from an attacker using their account, and you cannot investigate afterwards.

Finally, set expectations about the vendor's own hygiene. Ask that staff with access to your data use managed, patched devices and lose access promptly when they leave the vendor.

### What a good pattern looks like

For Contoso IT, a reasonable pattern is: named accounts in your identity provider with MFA, membership of a tiered administration group that cannot touch domain controllers, approval for elevated rights, a recorded session through a jump host, and an alert for any vendor login outside agreed hours. If Contoso IT is breached tomorrow, an attacker using a stolen engineer account would still face MFA, a limited scope, an approval step and an alert.

This is called defence in depth: no single control has to be perfect, because the next one catches what the first missed. It also shows why the earlier lessons matter together. Tiering decided how much effort Contoso IT deserved, the questionnaire checked its own hygiene, the contract required it to tell you promptly about a breach, and these technical limits reduce what a breach could do. Each layer makes the others cheaper to rely on.

### In practice

- Review every vendor account quarterly. Ask the vendor to confirm which engineers still need access and disable the rest.
- When a project ends, remove the access in the same change that closes the project ticket.
- Test your own assumption: ask whether you could see, in your logs, everything a vendor did last Tuesday.

### Common mistakes

- A single shared "vendor" account that nobody can attribute.
- Permanent, always-on VPN access with no source restrictions.
- Forgetting service accounts and API keys that keep working after the project ends.
- Granting SaaS apps "full access" during setup and never reducing it.
- Not logging vendor activity, so an incident cannot be investigated.

### Key ideas

- Apply least privilege, named accounts and MFA to every vendor.
- Prefer time-limited, approved, recorded access through a jump host over standing VPN access.
- Segment vendor connections and share the minimum data.
- Control API keys, service accounts and OAuth permissions, and rotate secrets.
- Log vendor activity and alert on anything unusual.

### Key terms

- **Least privilege**: giving only the access needed for the task.
- **Just-in-time access**: granting elevated access only for a short, approved window.
- **Jump host**: a hardened system through which remote administration is routed and logged.
- **Network segmentation**: splitting a network into zones with controlled traffic between them.
- **OAuth scope**: the set of permissions a connected app is allowed.

## Lesson 5: Monitoring and offboarding vendors

Signing the contract and turning on safe access is the middle of the vendor relationship, not the end. A vendor that was safe in January can be acquired, breached, or quietly change how it works by December. And when the relationship ends, the access and data you gave must be taken back, or a former supplier becomes an unmonitored door into your network. This lesson covers keeping watch while the contract runs and closing it cleanly.

### Monitor while the contract runs

Review critical vendors at least once a year, and whenever something changes: a new service you start using, an acquisition, a new subprocessor, a security incident at the vendor, or a failed audit. At each review, refresh the evidence (a new SOC 2 report, a current certificate) and check that the conditions you set at approval were actually met. A condition nobody checks is no condition.

Between reviews, watch for outside signals. Subscribe to the vendor's status page and security advisories. Set alerts for public breach reports about the vendor and for vulnerabilities in the vendor's products that you run (module 47). Security rating services give an outside-in score based on what they can observe about a company from the internet. Treat such a score as a prompt for questions rather than a verdict, because it measures only what is visible.

Also compare actual service with the SLA. Keep notes on outages, response times and unresolved tickets, because they become your evidence at renewal, when you can ask for improvements or switch.

Renewal is also the natural moment to re-tier the vendor. If Northwind has since added a new module that holds bank details, or Contoso IT now manages your cloud accounts as well as your file servers, the vendor has moved up a tier and deserves a deeper review than the one done at signing. Ask the relationship owner what has changed in the past year before you decide how much to assess.

### Plan for the day a vendor is breached

Assume it will happen and plan before it does. Know who to call at the vendor and how they will contact you, and agree this ahead of time. Write down what you will do if they report a breach: rotate the keys and passwords they hold, review their access logs, restrict or suspend their access, find out which of your data was involved, and decide your own notifications to regulators and customers (modules 66 and 67). Practise this in a tabletop exercise (module 77), because the first time you do it should not be during a real incident.

A useful rehearsal question is: if the vendor's engineer account was used by an attacker for three days, what would we look at, and could we see it? Walking through that with the IT and legal teams exposes missing logs, unclear contacts and notification duties nobody had assigned, while there is still time to fix them.

For critical services, also plan for the vendor failing or disappearing. Know your fallback: a second supplier, a manual workaround, or an export of your data that lets you restart elsewhere (module 75). A plan that only works while the vendor is healthy is not a plan.

### Offboarding: closing the door properly

When a contract ends or a vendor is replaced, access does not remove itself. Switching off the invoice leaves accounts, keys and firewall rules in place, and those become the forgotten entrances an attacker later finds. Use a checklist every time:

1. Disable or delete every vendor account, federation link and single-sign-on application registration.
2. Revoke API keys, tokens, certificates, VPN and remote-tool access, and OAuth consents. Rotate any shared secret they ever knew.
3. Remove firewall rules, allow lists and network connections.
4. Export your data in a usable form, then require secure deletion by the vendor with written confirmation, including backups within an agreed period.
5. Recover hardware, badges and tokens.
6. Update the vendor inventory, close the related register entries and record lessons learned.

Offboarding also applies to individual people. When a vendor employee leaves the vendor or the project, their access must end the same day, and your contract should oblige the vendor to tell you. Remember retention as well. Some records must be kept for legal reasons, so agree which, for how long and where, before data is deleted.

### Check afterwards

Trust but verify. After the contract ends, wait a short period and then search your directories, firewalls, key stores and logs for anything linked to the vendor that you missed. A sign-in by a "closed" vendor account is exactly the alert you want to catch early.

A practical way to do this is to keep the vendor's name and account naming pattern in a note, then search for it a month and a quarter after offboarding. Ask the vendor for a final statement that lists every system, key and data copy they still hold. Compare it with your own list. Any difference is a question to resolve before you consider the contract closed, and the answer goes into the lessons-learned note so the next offboarding is tighter.

### In practice

- When you add a vendor to the inventory, add a review date and a copy of the offboarding checklist at the same time.
- Store the exit plan alongside the contract so it is found when it is needed.
- After offboarding, record the date deletion was confirmed and keep that confirmation.

### Common mistakes

- Assessing once, at purchase, and never again.
- Switching off the invoice but leaving accounts, tokens and firewall rules active.
- Accepting "we deleted your data" with no confirmation.
- No plan for what to do if the vendor is breached.
- Failing to rotate secrets the vendor knew.

### Key ideas

- Review critical vendors yearly and whenever something changes, and keep refreshing the evidence.
- Watch advisories, breach news and vulnerabilities in vendor products.
- Plan in advance for a vendor breach and for a vendor failing.
- Offboarding means removing accounts, keys, network paths and getting written proof of data deletion.
- Check afterwards that nothing was missed.

### Key terms

- **Continuous monitoring**: tracking a vendor's risk through the contract.
- **Offboarding**: removing a vendor's access and recovering your data at the end.
- **Attestation of deletion**: written confirmation that data has been destroyed.
- **Exit plan**: the steps and fallback for leaving a vendor.
