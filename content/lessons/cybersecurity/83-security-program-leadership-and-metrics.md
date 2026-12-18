# Module 83: Security Program Leadership and Metrics

Running a security programme is different from doing security work. A leader decides what to do first, argues for money, measures progress, looks after the team and answers to people outside it: auditors, lawyers and the board. This module covers building a roadmap, writing a business case, using maturity models, keeping a team healthy, and working with audit, legal and the board. It builds on risk assessment (module 78), compliance (module 79) and security communication (module 82). Examples use invented organisations and figures.

## Lesson 1: Building a security roadmap

A roadmap turns a long list of worries into a short, ordered plan the business can follow and fund.

### Key ideas
- A **security roadmap** is a time-ordered plan of initiatives, usually covering 12 to 36 months, that moves the organisation from where it is to where it needs to be.
- Start from three inputs: the **current state** (assessments, audit findings, incidents), the **risks** that matter most to the business (module 78), and **constraints** (budget, people, change freezes, dependencies between projects).
- Prioritise by risk reduction per unit of effort. A cheap control that closes a likely, serious gap (for example MFA on remote access) goes before an expensive one that closes a remote risk.
- Respect **dependencies**. You cannot tune detections before logs are collected, or automate response before the process is written down.
- Each initiative needs an **owner**, an outcome you can check, a rough cost and a date. "Improve email security" is a wish; "enforce DMARC reject on the main domain by Q2" is an initiative.
- Mix **quick wins** (weeks), **foundations** (months) and **long-term bets**, and leave slack for incidents and surprises.
- Treat the roadmap as a living document. Review it each quarter and say openly what moved and why.

### In practice
A simplified first-year roadmap for a 400-person company:

```text
Quarter  Initiative                          Owner        Outcome
Q1       MFA for all remote access           IT lead      100% of VPN and email accounts
Q1       Central logging for servers         SecOps       Domain controllers and firewalls in the SIEM
Q2       Tested backups with offline copy    IT lead      Restore test passes, documented
Q3       Phishing-resistant MFA for admins   IAM lead     All admin accounts on FIDO2 keys
Q4       Incident response tabletop          CISO         Plan updated from exercise findings
```

### Common mistakes
- Filling the plan with tools instead of outcomes.
- Ignoring dependencies, so year-two projects start with nothing to build on.
- Promising more than the team can deliver, then losing trust when dates slip.

### Key terms
- **Roadmap**: a time-ordered plan of security initiatives.
- **Quick win**: a low-effort improvement that delivers value in weeks.
- **Dependency**: work that must finish before another initiative can start.
- **Initiative**: a defined piece of work with an owner, outcome and date.

## Lesson 2: Budget and business cases

Security competes with every other team for money. A **business case** explains what you want, why it matters in the business's terms, and what happens if the answer is no.

### Key ideas
- A business case states the **problem**, the **proposed solution**, the **options considered** (including doing nothing), the **cost** and the **expected benefit**.
- Cost has two parts: **capital** or one-off spend (licences, hardware, project work) and **running cost** (subscriptions, staff time, support, training). Tools often cost less to buy than to operate.
- Benefit is usually **risk reduction**, but also avoided cost, meeting a contract or legal requirement, and enabling revenue (a customer who will only sign with a SOC 2 report).
- Quantifying risk helps but is uncertain. Use ranges and name your assumptions. A simple method: expected annual loss is the likelihood per year multiplied by the impact if it happens. The inputs are estimates, so show them.
- **Return on security investment** figures are easy to overstate. Never invent statistics; use your own incident history, insurance data or published industry reports with the source named.
- Always offer **options**: a minimum, a recommended and a stretch version, with what each leaves uncovered.
- Speak the finance team's language: total cost over three years, who pays, and when.

### In practice
```text
Proposal: Endpoint detection and response for 450 laptops and servers
Problem:  Current antivirus missed two incidents last year; both found by users
Options:  A) Keep current tool          Cost: 0         Risk: unchanged
          B) EDR, managed by us         Cost: 62,000/yr plus 0.5 FTE
          C) EDR with managed service   Cost: 95,000/yr, 24x7 monitoring
Recommend: C. Our team has no night cover; ransomware often starts out of hours.
Benefit:  Faster detection, lower likely loss, satisfies two customer contracts
Assumptions: figures are estimates and reviewed with finance
```

### Common mistakes
- Using fear instead of evidence. Executives notice inflated claims.
- Showing the purchase price but not the staff time to run the tool.
- Asking for money without saying what the organisation gets for it.

### Key terms
- **Business case**: a written argument for a spending decision.
- **Capital and running cost**: one-off spend versus ongoing cost.
- **Expected annual loss**: likelihood per year multiplied by impact.
- **Options analysis**: comparing alternatives, including doing nothing.

## Lesson 3: Maturity models and measuring progress

A **maturity model** describes stages of capability so you can say where you are, where you are going and whether you are getting there.

### Key ideas
- Maturity models rate how well something is done, from informal to managed and optimised. Common sources include the **NIST Cybersecurity Framework** (organised around Govern, Identify, Protect, Detect, Respond and Recover in version 2.0, with implementation tiers), the **CIS Critical Security Controls** (with implementation groups for different organisation sizes), and the **C2M2** model for critical infrastructure.
- A typical scale runs from **ad hoc** (done by individuals, unrepeatable) through **defined** (written down), **managed** (measured) to **optimised** (continually improved). Check the exact levels of the model you choose.
- Higher is not always better. Choose a **target** level for each area based on risk. A small firm may reasonably stop at "defined" for physical security.
- Assess honestly and with evidence. A self-rating of "managed" needs measurements to back it up. Ask an independent person to review the scores.
- Measure progress with a few consistent **metrics**: coverage (percentage of devices with EDR), speed (mean time to detect and respond), hygiene (critical patches within policy) and outcomes (incidents by severity). Report trends, not one-off numbers.
- Keep the model and the scoring method stable, so a change in score means a real change.

### In practice
```text
Area               Current  Target  Evidence
Asset inventory    2        3       CMDB covers servers, not laptops
Logging            3        3       All servers send to SIEM
Incident response  2        3       Plan exists, never tested
Vendor risk        1        2       No vendor reviews done
```
Gaps between current and target feed the roadmap from lesson 1.

### Common mistakes
- Chasing a high score for its own sake instead of the risk it addresses.
- Changing the scoring method each year and then claiming progress.
- Counting a control as mature because a policy exists, with no evidence it operates.

### Key terms
- **Maturity model**: a staged description of how well a capability is performed.
- **Target state**: the maturity level chosen as right for the organisation's risk.
- **Metric**: a measurement used to track a result over time.
- **Trend**: how a metric changes across reporting periods.

## Lesson 4: Hiring and running a team, and on-call health

A security team is its people. Keeping them skilled, rested and engaged is part of the job, and a burnt-out team misses things.

### Key ideas
- **Hiring**: define the role from the work the roadmap needs. Hire for fundamentals and curiosity as well as tools. Write a clear job description with real requirements; a long list of certifications that nobody in the team holds puts good candidates off. Use structured interviews with the same questions and a practical exercise, so candidates are compared fairly.
- **Onboarding** should cover access, tools, the escalation process and a first small task in the first week, with a named buddy.
- **Growth**: give each person a development plan, time for training and labs, and a clear path (analyst, senior analyst, lead). Rotate people through detection, response and engineering where you can.
- **Alert fatigue** and constant interruption wear people out. Track alert volume per analyst and the share of alerts that are false positives, and tune or retire noisy rules.
- **On-call health**: a fair rota, a limit on how often one person is on call, time off after a night incident, handover notes and a clear escalation path. Compensate on-call time in line with your local rules and policy.
- Use **blameless reviews** after incidents. People who fear blame hide mistakes.
- Watch for signs of burnout: rising sick days, cynicism, missed handovers and resignations. Ask, and act on what you hear.

### In practice
Check on-call health with a few numbers each month:

```text
Metric                          This month  Target
Pages outside working hours     14          under 10 per person
Alerts closed as false positive 62%         under 40%
Handover notes completed        90%         100%
Overtime hours per analyst      11          under 8
```
Review them with the team and fix the cause: tune the noisy rule rather than asking people to endure it.

### Common mistakes
- Leaving one expert as the only person who can handle an area.
- Treating on-call as free time the business may use at will.
- Rewarding heroics at 3 a.m. instead of fixing what caused the page.

### Key terms
- **On-call rota**: the schedule of who responds to alerts outside normal hours.
- **Alert fatigue**: reduced attention caused by too many low-value alerts.
- **Blameless review**: a post-incident review focused on process, not fault.
- **Handover**: passing current context from one shift or person to the next.

## Lesson 5: Working with audit, legal and the board

A security leader is accountable to people who are not security specialists. Good working relationships with them make incidents, audits and funding decisions go better.

### Key ideas
- **Internal and external audit** test whether your controls work. Treat auditors as partners: give clear evidence (module 79), agree scope early, and respond to findings with an owner and a date. Never hide a weakness.
- **Legal and privacy counsel** advise on obligations: breach notification, contracts, regulators, and when to preserve evidence. Involve them early in a serious incident, and ask them to direct sensitive investigations where privilege might matter. Laws differ by country, so rely on your own counsel for specifics.
- **Notification clocks** can be short. GDPR, for example, expects notification of a personal data breach to the supervisory authority without undue delay and, where feasible, within 72 hours of becoming aware. Know your own obligations before an incident, not during one.
- **The board** has oversight, not operational duty. Give them a short, regular report: top risks, trend of key metrics, major incidents, progress on the roadmap and decisions you need. Use plain language and a consistent format.
- Be candid about uncertainty. "We believe coverage is 92% and we are verifying the remainder" earns more trust than a confident wrong figure.
- Agree **who speaks to whom**: regulators, customers and media should hear from named, prepared people, not the first analyst who answers the phone.

### In practice
A one-page quarterly board summary:

```text
Security update: Q3
Top risks:       1) Ransomware  2) Third-party data exposure  3) Account takeover
Trend:           MFA coverage 88% (was 71%); critical patches on time 94%
Incidents:       1 medium (phishing, contained, no data lost)
Roadmap:         4 of 5 Q3 initiatives complete; backup test moved to Q4
Decisions:       Approve funding for managed detection service (see business case)
```
Before an incident, hold a short call with legal and communications to agree contacts, approval steps and notification deadlines.

### Common mistakes
- Meeting legal for the first time in the middle of a breach.
- Giving the board raw technical metrics with no explanation of what they mean.
- Arguing with an audit finding instead of agreeing a fix and tracking it.

### Key terms
- **Internal audit**: an independent function inside the organisation that tests controls.
- **Privilege**: legal protection that can apply to communications with counsel.
- **Breach notification**: the duty to tell regulators or affected people about certain incidents.
- **Board oversight**: the board's responsibility to supervise, not run, risk management.
