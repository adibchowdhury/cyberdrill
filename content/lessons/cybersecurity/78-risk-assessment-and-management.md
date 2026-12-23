# Module 78: Risk Assessment and Management

Security teams never have enough time or money to fix everything. Risk management is how they decide what to fix first, what to live with, and how to explain those choices to people who do not read vulnerability reports. This module covers what risk is, how to identify assets, threats and vulnerabilities, how to score likelihood and impact, the four ways to treat a risk, and how to keep a risk register that stays useful. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and only systems you are authorised to assess.

## Lesson 1: What risk management is

Imagine you are the first security hire at Example Corp, a 200-person company. In your first week you collect a scanner report with 1,400 findings, a list of audit comments, and three requests from managers who each say their project is the most urgent. You cannot fix everything, and you have to explain to the finance director why you are fixing some things and not others. Risk management is the discipline that lets you do that. By the end of this lesson you should be able to define risk precisely, separate it from the words people confuse it with, and describe the loop that risk management follows.

### Risk is a chance of harm, not a weakness

In everyday speech "risk" can mean any bad thing. In security it has a narrower meaning: **risk** is how likely it is that something bad happens to something you value, combined with how bad that would be. Both halves matter. A fire that destroys the only data centre is very costly but unlikely in any given year. A phishing email that reaches staff every week is very likely but, if the mail filter and training work, usually costs little. Neither can be dismissed by looking at only one half, which is why people often write the idea as **risk = likelihood × impact**. It is a thinking aid, not a physical law, and later lessons show how to turn it into numbers.

Three words are often mixed up, and mixing them up ruins the conversation. A **vulnerability** is a weakness, such as a server missing a security update. A **threat** is something that could take advantage of a weakness: a ransomware gang, a careless employee, a flood. An **asset** is the thing of value that could be harmed, such as the customer database. A risk exists only when all three meet. A vulnerability on a server that holds nothing of value and cannot be reached is a finding, but it is not much of a risk. A scanner report is therefore an input to risk assessment, not the assessment itself.

Here is how that sounds when written as one sentence a manager can read: "An attacker who steals a staff password could read customer records, because the VPN does not require a second factor." You can see the threat (an attacker with a stolen password), the vulnerability (no multi-factor authentication) and the asset (customer records) in one line. Writing risks like this, instead of "VPN lacks MFA", is a habit worth building early, because it tells the reader why they should care.

### Inherent and residual risk

Risk is always measured against the controls that already exist. **Inherent risk** is the risk with no controls at all, which is useful as a worst case. **Residual risk** is what remains after the controls you have in place, and it is the number leadership actually lives with. Suppose a file server holds payroll data. With no backups and no antivirus, the ransomware risk is high. After you add tested backups and endpoint protection, the residual risk is lower, but it is not zero. You can never reach zero, because attackers adapt, staff make mistakes and new weaknesses appear. The goal is to bring residual risk down to a level the organisation has decided it can accept, which lesson 4 returns to.

### The risk management loop

Risk management is not a document you write once. It is a loop with these stages:

1. **Identify**: find the assets, threats and vulnerabilities that matter (lesson 2).
2. **Analyse**: estimate how likely each risk is and how much it would cost (lesson 3).
3. **Evaluate**: compare the results with what the organisation will tolerate, and rank them.
4. **Treat**: choose what to do about each risk (lesson 4).
5. **Monitor**: record the risks, watch whether they change, and feed new information back in (lesson 5).

The loop repeats because the business changes. A new cloud service, a merger, a new type of attack or an incident all change the answers. Published frameworks describe the same loop in more detail. NIST SP 800-30, "Guide for Conducting Risk Assessments", explains how to carry out the assessment part. NIST SP 800-37, the Risk Management Framework, covers managing risk across the life of a system, from preparing and categorising it to authorising and monitoring it. The NIST Cybersecurity Framework 2.0 groups this work under its Govern and Identify functions. ISO/IEC 27005 is the international guidance for information security risk management and pairs with the ISO/IEC 27001 standard. You do not need to memorise any of them now. Knowing they exist, and that they all describe the same loop, is enough, and it lets you answer when an auditor asks which method you follow.

### Who decides

One more idea runs through the whole module: security people assess risk, but business people own it. A **risk owner** is the person who has the authority and the budget to deal with a risk, such as the head of finance for a payroll risk. Security advises and recommends. The owner decides, and the decision is recorded. A risk with no owner is not being managed, it is only being worried about.

This split matters in practice. If security alone decides to accept a risk, the people who would suffer the loss never agreed to it. If the owner is named and signs the decision, the organisation has made a choice with its eyes open, and security has done its job by making the choice clear.

### In practice

- Start by asking the business what it cares about most: keeping the shop open, protecting customer data, meeting a contract. Security exists to protect those things, so they define what counts as serious.
- Turn each finding into a sentence with a threat, a weakness and an asset, as in the VPN example above. If you cannot fill all three, you have a finding and not yet a risk.
- When you hand a risk over, name the owner and the date by which you expect a decision.

### Common mistakes

- Using "risk" to mean "vulnerability" or "threat", so a scanner export is presented as a risk assessment.
- Treating the process as a yearly paperwork exercise instead of a loop that runs after every significant change.
- Expecting to remove all risk instead of reducing it to a level the business has agreed to accept.

### Key ideas

- Risk is the likelihood of harm combined with its impact, often written risk = likelihood × impact.
- A risk needs an asset, a threat and a vulnerability together; a scan finding alone is not a risk.
- Inherent risk is before controls, residual risk is after them, and residual risk is never zero.
- The loop is identify, analyse, evaluate, treat and monitor, then repeat.
- Security advises, and a named risk owner in the business decides.

### Key terms

- **Risk**: the likelihood of a threat harming an asset, combined with the impact.
- **Inherent risk**: risk before controls.
- **Residual risk**: risk remaining after controls.
- **Risk assessment**: the work of identifying, analysing and evaluating risks.
- **Risk owner**: the person accountable for deciding how a risk is treated.

## Lesson 2: Identifying assets, threats and vulnerabilities

You cannot rate a risk to something you do not know you have. A common beginner error is to start from a scanner and work inwards, ending with thousands of technical findings and no idea which ones matter. Good identification works the other way round: start from what the business values, then ask who or what could harm it, then ask what weaknesses would let them. This lesson follows Example Corp as it builds a first list, so you can do the same at your own workplace.

### Start with assets

An **asset** is anything of value to the organisation. Servers and laptops are assets, but so are the data on them, the cloud services the company subscribes to, the staff who hold privileged access, and less tangible things such as reputation and customer trust. Begin with an **asset inventory**: a list with at least the name, an owner and a description. For a small company a spreadsheet is enough. If one already exists from IT, use it as your starting point rather than building a second one, and then fill the gaps, which are usually data, third-party services and people.

Then give each asset a value, and ask the asset's owner rather than guessing. Value is not the purchase price of the machine. It is what losing the asset would cost: money, days of downtime, legal penalties, or lost trust. The CIA triad from module 1 gives you three questions to ask for each asset. What would it cost if the wrong people read it (confidentiality)? What if it were changed without anyone noticing (integrity)? What if nobody could use it for a day, or a week (availability)? A public brochure website matters little for confidentiality but may matter for availability. The HR database is the opposite.

```text
Asset            Owner      Value   Notes
HR database      Sam Lee    High    Personal data, payroll
Public website   Ana Cruz   Medium  Brochure site, 192.0.2.10
Build server     Dev lead   High    Holds code-signing keys
```

A three-level scale of High, Medium and Low is plenty to start. Agree what each level means with the business, for example that High means more than one day of downtime would stop customer orders, or that a breach would have to be reported to a regulator.

### Identify the threats

A **threat** is a possible cause of harm. It helps to group threats by who or what is behind them. There are criminals chasing money, through ransomware or fraud. There are malicious insiders and, far more often, careless ones who click a link or send a file to the wrong person. There are suppliers whose own breach reaches you (module 81), accidents such as a deleted database, and events such as fire, flood or power loss. Nation-state groups matter to some organisations and not to others, and an honest assessment says which.

Do not invent threats from imagination. Use evidence. Your own incident history shows what has already happened to you. Threat reports and sharing groups for your industry show what is happening to peers. The MITRE ATT&CK knowledge base (module 40) describes how real attackers behave, which helps you picture what a threat would do once inside. Government agencies publish alerts about active campaigns. A threat that is common against organisations like yours, and that you have seen in your own mail logs, deserves more attention than one you read about once.

### Find the vulnerabilities

A **vulnerability** is a weakness a threat could use. Technical weaknesses come from vulnerability scans (module 48), from configuration reviews against a baseline such as the CIS Benchmarks (module 16), and from penetration tests. But many serious weaknesses are not technical at all. A company with no checklist for removing accounts when staff leave has a process vulnerability. A team that shares one admin password has a people-and-practice vulnerability. Audit findings, near-misses and interviews with staff turn these up when scanners cannot.

### Join the three into scenarios

The test of whether you have a risk is whether you can write a **scenario**: a threat acts on a vulnerability in an asset, with a consequence. For example: "A ransomware gang, using a phished staff password, encrypts the file server, which holds payroll and customer contracts, and the company cannot operate for several days because the last backup was never tested." Notice that this scenario also reveals which controls matter, because it names the weak point (untested backups) and the consequence you need to avoid.

A short list of 10 to 20 well-written scenarios for the assets that matter most is a far better start than 1,400 unranked findings. Link each scenario back to the evidence behind it, such as the scan ID, the incident ticket or the audit finding, so someone can check your reasoning later.

### In practice

- Pull in evidence you already have: last quarter's scan results, incident tickets and audit findings. You do not have to collect everything fresh.
- Run a one-hour workshop with each department head and ask two questions: "What could stop you working?" and "What would be worst to lose?" The answers often reveal assets the inventory missed.
- Record the owner and value for every asset with the owner present, so nobody can later say security chose the values alone.

### Common mistakes

- Listing only servers and forgetting data, third-party services and people with privileged access.
- Letting security decide asset value without asking the business.
- Collecting hundreds of vulnerabilities with no link to the assets that matter.
- Naming threats from fear or fashion rather than from your own incidents and industry evidence.

### Key ideas

- Identification starts from assets and what they are worth, then threats, then vulnerabilities.
- Value is the cost of losing confidentiality, integrity or availability, agreed with the asset owner.
- Threats come from criminals, insiders, suppliers, accidents and natural events, and should be backed by evidence.
- Weaknesses include process and people gaps, not only software flaws.
- A usable risk is a scenario joining a threat, a vulnerability and an asset with a consequence.

### Key terms

- **Asset**: something of value that needs protection.
- **Threat**: a possible cause of harm, such as an attacker or a failure.
- **Vulnerability**: a weakness a threat could use.
- **Threat actor**: a person or group behind a threat.
- **Asset inventory**: the maintained list of assets with owners and values.

## Lesson 3: Scoring likelihood and impact

Once Example Corp has fifteen scenarios, the next question is which to deal with first. Scoring is how you make them comparable. The aim is a ranking that is consistent and that you can explain to someone who disagrees, not a number that pretends to be exact. This lesson covers the two main approaches, qualitative scoring with scales and quantitative scoring with money, and shows how to keep either honest.

### Qualitative scoring with a matrix

Qualitative analysis rates likelihood and impact on a small scale, usually 1 to 5, and combines them. Take the ransomware scenario for the file server. You judge likelihood to be 3 out of 5, because ransomware is common against organisations of your size but you have endpoint protection. You judge impact to be 5 out of 5, because every department would stop for days. Multiplying gives a score of 15 out of 25.

You then place the score on a **risk matrix**, a 5 × 5 grid with likelihood on one side and impact on the other. Cells are coloured in bands, so a score of 1 to 4 might be Low, 5 to 9 Medium, 10 to 16 High and 17 to 25 Critical. The picture is often called a **heat map**. Where you draw the bands is a decision for your organisation, and you should write it down once and keep it fixed so scores from different months are comparable.

The most important discipline is to **define the scale in words**. If "likelihood 4" means one thing to you and another to your colleague, the ranking is meaningless. A usable definition looks like this: likelihood 5 is expected several times a year, 4 about once a year, 3 once in a few years, 2 once in ten years, 1 less often than that. Impact 5 might be more than a week of downtime or a breach that must be reported to a regulator, impact 3 a day of downtime for one team, and impact 1 an annoyance. Agree these definitions with leadership before you score anything.

```text
Risk: Ransomware on file server
Likelihood: 3 (ransomware seen against peers, backups untested)
Impact: 5 (all departments stop for days)
Score: 15 -> High
```

Notice the reasoning in brackets. One line explaining each score lets another person challenge it, which is exactly what you want.

### Quantitative scoring with money

Sometimes leadership asks "how much could this cost us?" Quantitative analysis answers in money. It uses three terms, which you can follow with a worked example.

**Single loss expectancy (SLE)** is the expected cost of one occurrence. It is the asset's value multiplied by the **exposure factor**, the fraction of that value you would lose. **Annualised rate of occurrence (ARO)** is how many times a year you expect the event. **Annualised loss expectancy (ALE)** is SLE multiplied by ARO.

Suppose a customer database is worth 200,000. A breach would destroy about half of that value, so the exposure factor is 0.5 and SLE is 200,000 × 0.5 = 100,000. You estimate such a breach about once in ten years, so ARO is 0.1. ALE is 100,000 × 0.1 = 10,000 a year. This gives you a way to compare a control with the loss it prevents. A control costing 40,000 a year to stop a 10,000-a-year loss does not look like good value on this number alone, whereas a 2,000-a-year control does.

### Being honest about the numbers

Both methods turn opinions into numbers, and the numbers can look more certain than they are. A 3 for likelihood is a structured opinion, not a measurement. A figure such as an ARO of 0.1 usually comes from a guess unless you have real incident data. This does not make scoring useless, because consistent opinions still rank risks usefully. It means you should say so, show the reasoning, and avoid false precision. If you present a loss of "10,000" be ready to explain that it is a rough estimate, and consider giving a range. Never invent a dollar figure to look rigorous.

Two further points keep scores sensible. Likelihood depends on how active the threat is, how exposed the asset is, and how well your current controls work, so it falls when you add a control. Impact depends on the value of the asset and does not change with controls unless the control limits damage, such as a backup that shortens downtime. Score the risk as it stands today, with controls already in place, which gives you the residual risk from lesson 1.

### In practice

- Score with the asset owner and a technical person in the same room, so the business view of impact and the technical view of likelihood are both heard.
- Record one line of reasoning per score and the date.
- Re-score after a major change or incident. If an incident shows that a "rare" event happened, the likelihood was wrong and should be updated.

### Common mistakes

- Treating the numbers as facts instead of structured opinions.
- Inventing precise dollar figures with no data behind them.
- Scoring against a scale nobody defined, so two people give different results for the same risk.
- Multiplying scores and ignoring a very high impact: a 1 × 5 risk can still need a plan, such as a rare but business-ending event.

### Key ideas

- Qualitative scoring rates likelihood and impact on defined scales, multiplies them, and places the result on a heat map.
- Quantitative scoring uses SLE (cost of one event), ARO (events per year) and ALE = SLE × ARO.
- Scales must be defined in words and agreed before scoring.
- Scores are structured opinions, so record the reasoning and avoid false precision.
- Score the risk as it stands with current controls in place.

### Key terms

- **Qualitative analysis**: ranking risks with descriptive or numeric scales.
- **Quantitative analysis**: estimating risk in money.
- **SLE / ARO / ALE**: loss per event, events per year, expected loss per year.
- **Exposure factor**: the fraction of an asset's value lost in one event.
- **Heat map**: a grid that plots likelihood against impact.

## Lesson 4: Treatment: reduce, accept, transfer, avoid

A scored risk is only a number until someone decides what to do about it. The decision belongs to the risk owner, and there are four standard options. Knowing all four stops teams from assuming every risk must be fixed with a new tool. This lesson explains each option using the same Example Corp risks, then shows how to check that the treatment worked.

### The four options

Take the risk "VPN has no multi-factor authentication", scored 20 out of 25. The owner could do any of the following, and each fits some situations better than others.

**Reduce** (also called mitigate) means adding or improving controls so that likelihood or impact falls. Enforcing multi-factor authentication for all VPN users reduces the likelihood that a stolen password lets an attacker in. Other reducing controls include patching, backups, segmentation and staff training. This is the most common choice for high risks.

**Accept** means knowingly living with the risk. It is reasonable when the risk is low, or when the control would cost more than the loss it prevents, as the ALE example in lesson 3 showed. Acceptance must be a recorded decision by someone with the authority to take the loss, along with the reason and a date to look again. Silence is not acceptance. A risk that nobody addressed is simply unmanaged.

**Transfer** (or share) means moving some of the financial impact to someone else. The usual tools are cyber insurance and contracts in which a provider takes responsibility for certain failures. Be careful what this does and does not cover. Insurance may pay for recovery costs, but your customers still blame you, a regulator still holds you accountable, and policies often require certain controls before they pay. Transfer helps with the money, not the responsibility or the reputation.

**Avoid** means stopping the activity that creates the risk. If a legacy FTP server holds data nobody needs, retiring it removes the risk entirely. Not collecting personal data you have no use for is another example, and often the cheapest control there is. Avoidance is limited by the business, because you cannot avoid taking card payments if the company sells online.

### Appetite and tolerance

How does the owner know whether a residual risk is acceptable? Leadership sets a **risk appetite**, a statement of how much risk the organisation is willing to take to reach its goals. A bank might have very little appetite for data loss and more for trying new products. **Risk tolerance** is the acceptable variation around that appetite, for example "no single risk above a score of 15 without board approval". Security does not invent these; it asks for them. Without them, every debate about whether to accept a risk becomes a matter of personal opinion.

### Compare options and check the result

For a high risk, bring the owner at least two options with cost and effect. For the VPN, one option might be hardware tokens at a higher price, another an authenticator app at almost none, and a third, to accept the risk until the next quarter. Explain what each does to the score. The owner may pick a cheaper control that brings the score under tolerance, which is a good outcome.

After choosing, estimate the **residual risk**: the score you expect once the treatment is in place. If it is still above tolerance, treat it again. Then turn the treatment into a task that someone can be held to.

```text
Risk: VPN has no multi-factor authentication
Treatment: Reduce - enforce MFA for all VPN users
Owner: IT manager      Due: 31 Jan
Residual risk: Low (score 5)
```

Finally, check later that the control actually works. Enforcing MFA on the VPN does nothing for the risk if administrators are exempted or if a second, unprotected remote access route exists. Treatment is complete when the evidence shows the residual risk has really fallen, not when the ticket is closed.

Treatments can also create new risks. Moving a system to a cloud provider may avoid the risk of an ageing server room and introduce supplier and configuration risks. Note these when you choose.

Timing matters as well. Some treatments take months, and the risk stays at its current level until they finish. For a high risk, ask whether a quick interim control can lower it now while the full fix is built. For the VPN example, requiring MFA for administrators first, then for everyone, removes the most dangerous accounts from risk within days. Record the interim step and the new score, so the register shows risk falling in stages and the owner can see progress rather than a single date far away.

Finally, be explicit about who signs. A low risk may be accepted by the system owner. A high one may need a director. A critical one may need the board. Agreeing these approval levels in advance, together with the appetite and tolerance, saves arguments when a real decision arrives.

### In practice

- Offer two or three options for each high risk with cost, effort and the expected new score, then let the risk owner choose.
- Write every treatment as a task with an owner and a due date, and link it to the register entry.
- Put accepted risks on a review schedule, because conditions change and an accepted risk this year may be intolerable next year.

### Common mistakes

- Accepting a risk because the fix is inconvenient, without telling the owner or leadership.
- Buying insurance and assuming the problem is solved.
- Choosing a control without checking that it actually lowers the scored risk.
- Closing the task when the tool is installed, rather than when the weakness is gone.

### Key ideas

- The four treatments are reduce, accept, transfer and avoid.
- Acceptance is a recorded decision by someone with authority, not inaction.
- Transfer moves money, not responsibility or reputation.
- Appetite and tolerance come from leadership and tell you what is acceptable.
- Estimate residual risk after treatment, and verify the control works.

### Key terms

- **Mitigate / reduce**: lower likelihood or impact with controls.
- **Accept**: formally decide to tolerate a risk.
- **Transfer**: shift financial impact to another party.
- **Avoid**: stop the risky activity.
- **Risk appetite**: the level of risk leadership is willing to take.
- **Risk tolerance**: the acceptable variation around the appetite.

## Lesson 5: Keeping a risk register

Everything so far could be done in a good meeting and forgotten by Friday. A **risk register** is what makes risk management last. It is a maintained list of the organisation's risks, with scores, owners and treatments, and it is the record you open when an auditor, a new manager or the board asks "what are our biggest risks and what are we doing about them?" This lesson shows what goes in it, how to keep it current, and how to report from it.

### What an entry contains

Each row describes one risk, and a useful entry has the same handful of fields every time. There is an ID, so that tickets and reports can refer to it, and a clear description written as a scenario. It names the asset affected and the risk owner. It gives the likelihood, impact and resulting score, together with the one-line reasoning from lesson 3. Then it records the chosen treatment and its status, the expected residual risk, and a review date.

```text
ID    Risk                       Owner     L  I  Score  Treatment            Status
R-01  No MFA on VPN              IT mgr    4  5  20     Reduce: enforce MFA  In progress
R-02  Untested backups           Ops lead  3  5  15     Reduce: restore test Planned
R-03  Legacy FTP server          App lead  2  3  6      Avoid: retire        Planned
```

Read the table the way a manager would. R-01 scores highest and is already being worked on. R-02 is next and has not started. R-03 is low and will be removed by retiring the server. You can see priorities, owners and progress in seconds, which is the point of the register.

### Keep it current

A register that is not reviewed becomes a record of what worried you last year. Set a regular review, for example monthly for the top risks and quarterly for the rest, and put the date in each entry so overdue items stand out. Also review it after events that change the picture: a security incident, a major system change, a new supplier, a merger, or a new threat that affects your industry. When a risk changes, update the score and add a note of why, instead of overwriting history. When a risk is closed, record the date and reason and keep the entry.

Link entries to the real work. The treatment should point to the ticket that implements it, and the risk should point to the audit finding or scan result that raised it. That way a reader can follow the trail from worry to action to result, and the register stays honest because it can be checked against evidence.

### Report what each audience needs

A register of 200 rows is a working document, not a report. Technical teams want detail, while the board wants the top ten risks, how the picture has changed since last time, and the decisions you need from them, such as approving budget, accepting a risk formally or reassigning an owner. Present a short list sorted by score with a recommendation beside each, because a leader can act on "approve MFA rollout, 8,000" in a way they cannot act on a table of numbers.

To show change over time, track a few **key risk indicators (KRIs)**. A KRI is a measurement that signals whether risk is rising or falling, for example the percentage of critical patches overdue, the number of accounts without MFA, or the share of backups tested in the last quarter. A rising KRI warns you before an incident does. Choose indicators you can measure reliably from existing data and report them at the same time each period.

Indicators are most useful with a threshold. If the share of tested backups drops below 80 percent, or overdue critical patches exceed 10, someone is asked to act. Without a threshold, a KRI is only a graph that people glance at. Agree the thresholds with the risk owners when you introduce each indicator, and link each KRI to the register entry it informs, so a worsening number prompts a re-score of the matching risk.

A good register also records assumptions. If you scored backup risk assuming a restore test every quarter, write that down. When the test is skipped, the assumption fails and the score is no longer valid. This habit turns the register from a list into a model of how your organisation expects its controls to behave.

### Protect the register

The register lists your weaknesses and how long they will exist, which is exactly what an attacker would like to read. Keep it in a shared location with access limited to people who need it, and share summaries rather than the full register when you can. Treat it as sensitive data (module 59).

Keep a record of who changed what and when, so that a score cannot quietly be lowered to make a report look better. If the register lives in a spreadsheet, use version history. If an auditor later asks why a risk was accepted, the answer should be in the register, with the name of the approver and the date, not in someone's memory.

### In practice

- Start with a spreadsheet kept in a controlled folder. Move to a tool only when the spreadsheet becomes a burden.
- Before each leadership meeting, sort by score, select the top ten, and write the decision needed beside each.
- After an incident, check which register entry it matches. If there is none, you have found a gap in your identification, and you should add the risk and improve the process.

### Common mistakes

- Building the register once and never reviewing it.
- Listing risks with no owner, no date or no treatment.
- Sharing the full register widely, or presenting it to leadership without recommendations.
- Overwriting old scores, which removes the history that shows whether risk is going down.

### Key ideas

- A register entry holds an ID, a scenario, an asset, an owner, scores, a treatment with status, residual risk and a review date.
- Review on a schedule and after incidents or significant changes.
- Link entries to tickets and evidence so the register can be checked.
- Report the top risks and the decisions needed, not every row.
- Key risk indicators show whether risk is rising or falling, and the register itself is sensitive.

### Key terms

- **Risk register**: a maintained list of risks with scores, owners and treatments.
- **Risk owner**: the person accountable for a risk and its treatment.
- **Key risk indicator (KRI)**: a measure that shows risk is changing.
- **Review date**: when an entry must next be checked.
