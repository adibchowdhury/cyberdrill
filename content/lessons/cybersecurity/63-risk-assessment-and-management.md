# Module 63: Risk Assessment and Management

Security teams never have enough time or money to fix everything. Risk management is how they decide what to fix first, what to live with, and how to explain those choices to people who do not read vulnerability reports. This module covers what risk is, how to identify assets, threats and vulnerabilities, how to score likelihood and impact, the four ways to treat a risk, and how to keep a risk register that stays useful. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and only systems you are authorised to assess.

## Lesson 1: What risk management is

Risk is the chance that something bad happens, combined with how bad it would be. Risk management is the repeated process of finding risks, ranking them and choosing what to do about each.

### Key ideas
- A common working definition: **risk = likelihood × impact**. A flood that is very unlikely but would end the business, and a phishing email that happens weekly but costs little, can both matter.
- Risk is not the same as a vulnerability. A vulnerability is a weakness; a **threat** is something that could exploit it; the **risk** is the chance and cost of that actually happening to something you value.
- **Inherent risk** is the risk before any controls. **Residual risk** is what is left after controls are in place. You never reach zero.
- Frameworks give the process a shape: **NIST SP 800-30** (guide for conducting risk assessments), **NIST SP 800-37** (Risk Management Framework), **NIST CSF 2.0** (the Identify function) and **ISO/IEC 27005** (information security risk management).
- The cycle is: identify, analyse, evaluate, treat, monitor, then repeat. It is a loop, not a one-off project.

### In practice
- Write the risk as a sentence a manager can read: "An attacker who steals a staff password could read customer records because the VPN has no multi-factor authentication."
- Ask the business what it cares about most before looking at technology. Security exists to protect those things.
- Agree who owns each risk. A risk without an owner is not managed.

### Common mistakes
- Using "risk" to mean "vulnerability" or "threat", so a scanner report is mistaken for a risk assessment.
- Treating the process as a yearly paperwork exercise instead of a loop.
- Expecting to remove all risk instead of reducing it to an acceptable level.

### Key terms
- **Risk**: the likelihood of a threat harming an asset, combined with the impact.
- **Inherent risk**: risk before controls.
- **Residual risk**: risk remaining after controls.
- **Risk assessment**: the work of identifying, analysing and evaluating risks.

## Lesson 2: Identifying assets, threats and vulnerabilities

You cannot rate a risk to something you do not know you have. Identification starts with assets and works outwards.

### Key ideas
- An **asset** is anything of value to the organisation: data, systems, people, services, reputation. **Asset valuation** asks what losing it would cost, in money, downtime, legal exposure or trust.
- The CIA triad (module 1) helps you value an asset: how bad is losing its confidentiality, integrity or availability?
- **Threats** include criminals, malicious or careless insiders, suppliers, accidents and natural events. Sources include MITRE ATT&CK, threat reports, your own incident history and industry sharing groups.
- **Vulnerabilities** come from scanners (module 40), configuration reviews against CIS Benchmarks, penetration tests, audits, and process gaps such as no offboarding checklist.
- A usable scenario joins the three: a threat acts on a vulnerability in an asset. If one part is missing, it is not yet a risk.

### In practice
- Start from your asset inventory. A small spreadsheet is enough:

```text
Asset            Owner      Value   Notes
HR database      Sam Lee    High    Personal data, payroll
Public website   Ana Cruz   Medium  Brochure site, 192.0.2.10
Build server     Dev lead   High    Holds signing keys
```

- Tag each asset with a value of High, Medium or Low, agreed with its owner, not guessed by security alone.
- Pull in existing evidence: last quarter's scan results, incident tickets, audit findings.

### Common mistakes
- Listing only servers and forgetting data, third-party services and people with privileged access.
- Letting security decide asset value without asking the business.
- Collecting hundreds of vulnerabilities with no link to assets that matter.

### Key terms
- **Asset**: something of value that needs protection.
- **Threat**: a possible cause of harm, such as an attacker or a failure.
- **Vulnerability**: a weakness a threat could use.
- **Threat actor**: a person or group behind a threat.

## Lesson 3: Scoring likelihood and impact

Scoring makes risks comparable so you can rank them. The aim is consistent, explainable ranking, not false precision.

### Key ideas
- **Qualitative** scoring uses scales such as 1 to 5 for likelihood and impact, then multiplies them. A 5×5 grid, often called a **heat map**, turns the score into Low, Medium, High or Critical.
- **Quantitative** scoring uses money. **Single loss expectancy (SLE)** is the cost of one event: asset value × exposure factor. **Annualised rate of occurrence (ARO)** is how often per year it is expected. **Annualised loss expectancy (ALE)** = SLE × ARO.
- Worked example: a database worth 200,000 loses 50% of its value in a breach (SLE 100,000) and a breach is expected once every 10 years (ARO 0.1). ALE = 100,000 × 0.1 = 10,000 per year. A control costing 40,000 a year to prevent that would not be good value on this number alone.
- Write down scale definitions. "Likelihood 4" might mean "expected once or more a year"; "Impact 4" might mean "over a day of downtime or a reportable breach".
- Likelihood depends on threat activity, how exposed the asset is and how well controls work. Impact depends on asset value.

### In practice
- Score with the asset owner and a technical person in the same room, so both views are heard.
- Record the reasoning for each score in one line, so someone else can challenge it later.

```text
Risk: Ransomware on file server
Likelihood: 3 (ransomware seen against peers, backups untested)
Impact: 5 (all departments stop for days)
Score: 15 -> High
```

### Common mistakes
- Treating numbers as facts. They are structured opinions; say so.
- Inventing precise dollar figures with no data behind them.
- Scoring against a scale nobody defined, so two people give different results.

### Key terms
- **Qualitative analysis**: ranking risks with descriptive or numeric scales.
- **Quantitative analysis**: estimating risk in money.
- **SLE / ARO / ALE**: loss per event, events per year, expected loss per year.
- **Heat map**: a grid that plots likelihood against impact.

## Lesson 4: Treatment: reduce, accept, transfer, avoid

Once a risk is scored, the organisation chooses what to do. There are four standard options.

### Key ideas
- **Reduce (mitigate)**: add or improve controls so likelihood or impact falls. Examples: multi-factor authentication, patching, backups, segmentation.
- **Accept**: knowingly live with the risk, usually because it is low or the control costs more than the loss. Acceptance must be a recorded decision by someone with authority, not silence.
- **Transfer (share)**: move part of the financial impact to another party, such as cyber insurance or a contract with a provider. Responsibility and reputation stay with you.
- **Avoid**: stop the activity that creates the risk, for example retiring a legacy system or not collecting data you do not need.
- **Risk appetite** is how much risk the organisation is willing to pursue to reach its goals. **Risk tolerance** is the acceptable variation around that. Leadership sets these; security applies them.
- After treatment, estimate the **residual risk** and check it is within appetite. If not, treat again.

### In practice
- Propose at least two options for high risks with cost and effect, then let the risk owner choose.
- Make treatments tasks with an owner and a date:

```text
Risk: VPN has no multi-factor authentication
Treatment: Reduce - enforce MFA for all VPN users
Owner: IT manager      Due: 31 Jan
Residual risk: Low
```

- Review accepted risks on a schedule, because conditions change.

### Common mistakes
- Accepting a risk because the fix is inconvenient, without telling the owner or leadership.
- Buying insurance and assuming the problem is solved.
- Choosing a control without checking it actually lowers the scored risk.

### Key terms
- **Mitigate / reduce**: lower likelihood or impact with controls.
- **Accept**: formally decide to tolerate a risk.
- **Transfer**: shift financial impact to another party.
- **Avoid**: stop the risky activity.
- **Risk appetite**: the level of risk leadership is willing to take.

## Lesson 5: Keeping a risk register

A risk register is the living record of all this work. It is how risk management survives past the meeting where it was started.

### Key ideas
- A typical register entry holds: an ID, a clear description, the asset, the owner, likelihood, impact, score, treatment and its status, residual risk, and a review date.
- A register is only useful if it is **current**. Review it on a fixed schedule, and also after incidents, major changes, new suppliers and new threats.
- Link register entries to evidence and work items: the ticket that implements the fix, the audit finding, the scan result.
- Report in a form the audience can use. Boards want the top risks, trends and decisions needed, not 200 rows. Technical teams want the detail.
- Track **key risk indicators**, such as the percentage of critical patches overdue, to show whether risk is rising or falling.

### In practice
- Keep the register somewhere shared and access-controlled, because it describes your weaknesses. A simple table works:

```text
ID    Risk                       Owner     L  I  Score  Treatment            Status
R-01  No MFA on VPN              IT mgr    4  5  20     Reduce: enforce MFA  In progress
R-02  Untested backups           Ops lead  3  5  15     Reduce: restore test Planned
R-03  Legacy FTP server          App lead  2  3  6      Avoid: retire        Planned
```

- Sort by score, present the top ten, and ask for decisions: approve funding, accept, or reassign.
- Close entries with a date and a reason, and keep them for history.

### Common mistakes
- Building the register once and never reviewing it.
- Listing risks with no owner, no date or no treatment.
- Sharing the full register widely, or presenting it to leadership without recommendations.

### Key terms
- **Risk register**: a maintained list of risks with scores, owners and treatments.
- **Risk owner**: the person accountable for a risk and its treatment.
- **Key risk indicator (KRI)**: a measure that shows risk is changing.
- **Review date**: when an entry must next be checked.
