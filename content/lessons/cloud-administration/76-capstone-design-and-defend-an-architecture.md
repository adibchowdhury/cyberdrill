# Module 76: Capstone: Design and Defend an Architecture

This is the last module of the path. You have learned the parts: accounts, identity, networks, compute, storage, monitoring, automation, security, cost and operations. A senior cloud role asks you to put them together, make choices when there is no perfect answer, and explain those choices to people who will question them. In this capstone you design a landing zone, network and disaster recovery plan for a fictional company, put numbers on it, and present it. The module teaches the method: gather requirements, record decisions, draw the design, estimate cost and risk, then defend the trade-offs.
## Lesson 1: Gathering requirements and constraints

A design is only good relative to what it has to do. Picture two architects given the same sentence, "move our web shop to the cloud". One builds a single virtual machine with a database on it. The other builds two regions, a firewall and a private network. Both followed the sentence, and at least one of them is wrong, because nobody told them how much downtime the shop can survive or how much the company can spend. Most weak architectures come from skipping this step and designing for an imagined customer. This lesson teaches you how to turn a vague request into a short, agreed list of requirements, constraints and assumptions that you can design against and test later. Through the whole module we use one fictional company, Contoso Retail, so that every lesson builds on the same facts.

### Meet Contoso Retail

Contoso Retail has 600 staff, a customer web shop for customers in Europe, and a stock system that tells the warehouse what to pick. Together they hold about 4 TB of data. Card payments are handled by a third-party payment provider, so Contoso never stores card numbers itself. The IT team has six people. The company runs everything in a leased on-premises data centre, and the lease ends in 12 months. The finance director has said the cloud bill should stay around 25,000 euros a month. You are the cloud architect, and your first job is not to draw anything. It is to find out what "works" means for these people.

### Functional and non-functional requirements

A **requirement** is a statement of something the finished system must do or be. Requirements come in two kinds. **Functional requirements** say what the system does: customers can search products, place an order and pay; the warehouse can see which items to pick. **Non-functional requirements** say how well it must do it: how available it is, how fast it responds, how secure it is, how quickly it recovers, which laws it must obey and what it costs to run.

The distinction matters because the two kinds affect the design very differently. The functional requirements tell you what the application is, and the application team usually owns them. The non-functional requirements decide the architecture you build around it. A web shop that must survive the loss of a whole data centre is built differently from one that may be offline overnight, even though both let customers place orders. As the architect, you spend most of your time on the non-functional side.

### Making requirements measurable

Words such as "highly available", "fast" and "secure" cannot be tested, so two people read them in two ways. A useful requirement has a number and a way to check it. Compare "the shop must be highly available" with "the checkout must be available 99.9% of each month, and after a disaster it must be working again within 1 hour with at most 15 minutes of orders lost". The second version contains three measures you already know from earlier modules. The availability target is a **service level objective (SLO)**. The time allowed to restore service is the **recovery time objective (RTO)**. The amount of recent data you can afford to lose is the **recovery point objective (RPO)**.

Numbers also let you discuss cost honestly. Microsoft's Azure Well-Architected guidance points out that criticality is a business decision: Azure does not decide what is mission critical, the business does. If you ask "how long can checkout be down before we lose real money?", the sales director can answer. If you ask "do you want high availability?", the answer is always yes, and the answer is useless. Different parts of the same system can also get different numbers. Contoso's checkout needs a 1-hour RTO, while an internal reporting tool can wait 8 hours, and it would be wasteful to build both to the stricter target.

### Constraints and assumptions

A **constraint** is a limit on the design that you did not choose and cannot change. Contoso's constraints include the 25,000 euro monthly budget, the 12-month deadline, the six-person team, and the rule that personal data about European customers stays in Europe. The last is an example of **data residency**, a legal or contractual requirement that data is stored in a particular country or region. Other common constraints are compliance frameworks such as PCI DSS for card data, existing contracts, existing systems you must connect to, and the skills of the people who will run the result. That last one is easy to forget. A design using a technology nobody on a six-person team has operated is a risk, however good it looks on paper.

An **assumption** is something you believe is true but have not confirmed. Assumptions are normal, because nobody has complete information at the start, but they are dangerous when they stay hidden. Suppose you assume the busiest sale day brings 700 orders a minute, size everything for it, and the real figure turns out to be 2,000. Write each assumption down with the name of the person who will confirm it, so it becomes a task rather than a surprise.

### Questions to ask and priorities to set

Good requirements come from good questions. Who uses the system, and from where? How many people, and how fast could that grow? What happens to the business if the system is down for an hour, and what if it is down for a day? Which data is sensitive or regulated? Who will support it at 3 a.m.? What already exists that the new system must talk to? The answers go into a short requirements document that the stakeholders, the people with an interest in or authority over the outcome, read and approve before you design anything.

Finally, separate what is a **must have** from what is **nice to have**. If every item is a must, you have no room to trade one thing against another, and the design cannot be finished within the budget. Design decisions are trade-offs, and trade-offs need priorities.

### In practice

You run a workshop with Contoso's sales director, warehouse manager, security lead and finance director, and write the result as a summary the whole group can sign:

```text
Business goal: Move the web shop and stock system to Azure before the data centre lease ends (12 months).
Availability: 99.9% for checkout; internal systems 99.5%.
Recovery: RTO 1 hour, RPO 15 minutes for orders; RTO 8 hours, RPO 24 hours for internal tools.
Security/compliance: Card data stays with the payment provider; personal data stays in the EU; MFA for all staff.
Scale: 200 orders per minute at peak, 3 times that during sales.
Constraints: 6-person IT team; budget about 25,000 EUR a month; Windows and Linux workloads; existing office VPN.
Assumptions: Sales traffic stays under 700 orders per minute (owner: sales director).
```

Each line tells you what to design and what to test. The recovery line says you will need cross-region recovery for orders but not for internal tools. The scale line says to size for 600 orders a minute, with headroom. The assumption line has an owner, so someone is responsible for checking it. Next to the summary, keep a list of open questions with an owner and a date. Then turn every non-functional requirement into a check you can run later: a failover drill for the recovery targets, an availability alert for the SLO and a policy compliance report for the data residency rule.

### Common mistakes

- Starting to draw boxes before the availability and recovery targets are known.
- Writing requirements that nobody can test, such as "must be fast".
- Ignoring constraints like team skills and budget, then proposing something nobody can run or pay for.
- Leaving assumptions unwritten, so they surface after the design is approved.
- Treating the first list as final instead of revisiting it when the answers change.

### Key ideas

- Functional requirements say what the system does. Non-functional requirements say how well, and they decide most of the architecture.
- A requirement is useful only when it is measurable. SLO, RTO and RPO turn "highly available" into numbers.
- Constraints are limits you cannot change. Assumptions are beliefs you have not confirmed, and each needs an owner.
- Ask about users, growth, impact of downtime, sensitive data, support hours and existing systems.
- Agree the requirements document with stakeholders, and separate must have from nice to have.

### Key terms

- **Functional requirement**: something the system must do.
- **Non-functional requirement**: a quality the system must have, such as availability, security or recovery speed.
- **Constraint**: a limit imposed on the design that you cannot change.
- **Assumption**: something believed true but not yet confirmed.
- **Data residency**: a rule that data must be stored in a certain country or region.
- **Stakeholder**: a person with an interest in or authority over the outcome.

## Lesson 2: Writing architecture decision records

Imagine you join Contoso's IT team a year after the migration and find that the whole web shop sits behind one firewall in a hub network. You wonder why. The architect has left, the meeting notes are lost, and changing it might break something nobody remembers. Teams meet this problem all the time, and the usual fix is a small habit: whenever you make an important design decision, write down what you chose, why, and what else you considered. That short document is an **architecture decision record**, or **ADR**. By the end of this lesson you can write one, decide which decisions deserve one, and keep a set of them in a repository where they stay useful.

### What an ADR is, and what deserves one

An ADR records a single decision. It is not a design document and it does not describe the whole system. It answers one question, "why did we do it this way?", for the person who asks it months later. That person may be a new colleague, an auditor, or you after you have forgotten the details.

Not every choice needs a record. Naming a resource group does not. Write an ADR when a decision is expensive to reverse, affects many people, or is the kind of thing others will ask about. For Contoso, those include which region to use, whether to run one region or two, how the network is laid out, whether the web tier runs on virtual machines or on App Service, which database to use, and how staff identities are managed. If you notice a decision taking more than a short conversation to settle, it probably belongs in an ADR.

### The parts of a record

A widely used format, popularised by Michael Nygard, keeps an ADR to one page with a few fixed parts. The **title** names the decision. The **status** says where it stands: proposed, accepted, or superseded, which means replaced by a later decision. The **context** describes the situation and the forces acting on it: the requirements, the constraints, and anything else that pushes the choice one way or another. The **decision** states what you chose in a sentence or two. The **consequences** list what becomes easier, what becomes harder, and what new risks the choice creates.

Many teams add a section for **options considered**, and you should. A decision with no alternatives is probably not a decision. It was just a thing someone did. Writing down the options you rejected, and why, shows that the choice was weighed, and it stops the same idea being proposed again every few months. Include honest costs for each option. If the chosen option is more expensive or harder to run than the rejected one, say so, because that is exactly what the future reader wants to know.

### Reasons must trace back to requirements

The most useful sentence in an ADR is the one that links the decision to a requirement from lesson 1. "We chose a zone-redundant database because the checkout RTO is 1 hour and the RPO is 15 minutes" is a reason a reviewer can check. "It is best practice" is not a reason, and neither is "I have used it before". If you cannot connect a decision to a requirement, either a requirement is missing, which is worth finding out, or the decision is not needed.

The well-known frameworks help you find the decisions that need making. The Azure Well-Architected Framework has five pillars: reliability, security, cost optimization, operational excellence and performance efficiency. AWS has a similar framework that adds a sixth, sustainability. Walk through each pillar and ask what you decided for Contoso. If a pillar has no decision against it, you may have forgotten it.

### Keeping records honest over time

ADRs are history, so you do not rewrite them. When a decision changes, you write a new ADR, say that it replaces the old one, and mark the old one "superseded by ADR-012". Both stay in the repository. The trail from the first choice to the current one is valuable, because it shows what was known when each decision was made. Rewriting the old record destroys that, and it makes the team look as if it had always been right.

Keep each record short, around one page, and keep it as plain text in the same Git repository as the infrastructure code, numbered in order. A new ADR arrives as a pull request, so the review is the discussion: colleagues can question the options and the reasoning before the decision is final. If the document is long, nobody reads it. If it lives in a separate wiki, nobody updates it.

### In practice

Contoso needs separate networks for the web shop, the stock system and shared services, and the security lead insists all outbound traffic is inspected. You write this record:

```markdown
# ADR-004: Use a hub-and-spoke network with a single hub firewall

Status: Accepted (2026-12-18)

## Context
Contoso needs separate networks for the web shop, stock system and shared services.
All outbound traffic must be inspected. The IT team has six people. Peak firewall throughput is about 2 Gbps.

## Options considered
1. Flat network with NSGs only: simple, but no central inspection and hard to audit.
2. Hub-and-spoke with Azure Firewall in the hub: central rules and logs; a fixed monthly charge plus data processing.
3. Virtual WAN: good for many branches; more than we need for one region and one office.

## Decision
Use hub-and-spoke with Azure Firewall Standard in the hub, with one spoke per workload.

## Consequences
- Easier: one place for outbound rules, logs and DNS.
- Harder: user-defined routes must be kept correct; the firewall is a shared dependency.
- Risk: a firewall outage affects all spokes. Mitigation: zone-redundant deployment.
Linked requirements: R3 (inspect outbound traffic), R7 (audit).
```

Read it as a stranger would. Context gives the forces. The three options show the choice was real. The consequences admit the cost, and the last line points back to numbered requirements. To get started, create a `docs/adr/` folder with a template file so every record has the same shape, and number them `0001`, `0002` and so on. For the capstone, aim for six to ten records: landing zone and subscriptions, identity and access, network, compute platform, data and backup, disaster recovery, monitoring, and cost control.

### Common mistakes

- Writing a decision with no alternatives and no reasons.
- Writing the records after the work is finished, from memory, so the real alternatives are forgotten.
- Writing long essays that nobody reads.
- Editing old records instead of superseding them.
- Recording trivial choices and skipping the costly ones.

### Key ideas

- An ADR captures one important decision, the reasons and the alternatives, so the question "why?" has an answer later.
- Write one when a decision is expensive to reverse, affects many people, or will be asked about.
- The parts are title, status, context, options considered, decision and consequences.
- Tie every decision to a requirement, and be honest about what it makes harder.
- Never edit history: supersede a record with a new one, and keep records short and in Git.

### Key terms

- **ADR**: a short record of one architecture decision, its reasons and its consequences.
- **Context**: the situation and requirements behind a decision.
- **Superseded**: replaced by a newer decision.
- **Trade-off**: giving up one benefit to gain another.
- **Well-Architected Framework**: a provider's set of design pillars used as a checklist for reviewing a design.

## Lesson 3: Diagramming the design

A diagram shows the shape of a system on one page, and a good one saves an hour of talking. A bad one, such as a huge poster of unlabelled boxes, makes people nod politely and understand nothing. Different readers also want different things. A manager wants to know what the system is for. A security reviewer wants to see where the internet meets your network. A new engineer wants to know which service talks to which. This lesson shows how to draw a small set of diagrams for Contoso Retail, each answering one question for one audience, and how to label them so they can be reviewed and kept up to date.

### One diagram per question

The first rule is to avoid one diagram of everything. If you put the landing zone, the network, the request flow and the recovery paths on one page, nobody can read it. Instead, make several, each with a clear audience and a clear question. The **C4 model**, created by Simon Brown, is a popular way to organise this. It describes software at four levels of zoom: **context** (your system as one box, with the people and other systems around it), **containers** (the main applications and data stores inside it), **components** (the parts inside one container) and code. For a cloud design, the first two levels plus a network view are usually enough.

For the Contoso capstone, draw four pictures. A **landing zone diagram** shows the management groups, subscriptions and policies that organise the Azure environment. A **network diagram** shows the hub and spoke networks, address ranges, the firewall, the connection to the office and the DNS. A **request flow** follows one customer order from browser to database and back. A **recovery diagram** shows the primary and secondary regions, how data is copied between them and which path traffic takes after a failover. Each answers a different question, and each can be checked against a different requirement.

### What to show

A diagram is a model, so it should show what matters for its question and leave out the rest. Four things are almost always worth showing.

**Trust boundaries** are the lines where the level of trust changes: where the public internet meets your network, where one team's responsibility ends, where a production network separates from a test one. Reviewers look for these first, because most security decisions are made at a boundary. **Data flows** are the paths data takes, with a direction on every arrow, because a line without a direction does not tell you who starts the conversation. **Identity** matters because services must prove who they are: show what authenticates to what, and whether it uses a managed identity, a password or a certificate. And **placement** shows which region and which availability zone each component sits in, since that determines what survives a failure.

### Real names and numbers

Label everything with specifics. Write the address range of each network, such as 10.10.0.0/16 for the web shop spoke. Write the region, such as West Europe. Name the service and its pricing tier, such as Azure Firewall Standard. Put a protocol and port on each arrow, such as HTTPS 443. A diagram full of boxes labelled "app" and "database" cannot be reviewed, because there is nothing to check. A diagram with addresses can be checked against the deployed network, and one with ports can be checked against the firewall rules.

Use one notation throughout. A rectangle should always mean the same kind of thing, and a legend should explain colours and line styles. Use the official Azure or AWS icon sets so readers recognise services without a key. Do not mix styles, because the reader then wonders whether the difference means something.

### Diagrams as files in Git

Pictures drawn in a slide tool go out of date because nobody wants to redraw them. A good answer is to keep diagrams as text. **Mermaid** is a text-based diagramming language: you write a short description and a viewer draws it, so the source can sit in Git beside the code, be reviewed in a pull request and show exactly what changed. For drawings that need more freedom, such as network and landing zone diagrams, tools like draw.io (diagrams.net) and Microsoft Visio are common. Whichever you use, keep the source file in the repository, export PNG or SVG for slides, and put a date and version on each diagram. An out-of-date diagram is worse than none, because people trust it.

### In practice

Here is a Mermaid description of Contoso's network. Mermaid draws it as a diagram; in this lesson you read it as text:

```text
flowchart LR
  Internet --> FD[Front Door + WAF]
  FD --> AppGw[Application Gateway - spoke web]
  subgraph Hub[Hub VNet 10.0.0.0/16]
    FW[Azure Firewall]
    VPN[VPN Gateway]
  end
  subgraph SpokeWeb[Spoke: web shop 10.10.0.0/16]
    AppGw --> Web[Web tier - 3 zones]
    Web --> SQL[(Azure SQL - zone redundant)]
  end
  subgraph SpokeStock[Spoke: stock 10.20.0.0/16]
    StockApp[Stock app]
  end
  Web --> FW
  StockApp --> FW
  FW --> Internet
  VPN --- Office[Office network 192.168.0.0/16]
```

Each `subgraph` is a boundary with its own address range. The arrows show who talks to whom, and the arrows into `FW` show that both spokes send outbound traffic through the firewall, which is the decision recorded in the previous lesson. Notice how the diagram and the ADR support each other.

Test every diagram against the requirements. Pick one, such as "inspect all outbound traffic", and trace it with your finger. Does every path to the internet pass through the firewall? If you cannot follow it, either the picture or the design is incomplete. Do the same with the recovery requirement on the recovery diagram: can you point to where the data is copied and where traffic switches?

### Common mistakes

- Drawing one huge diagram that nobody can read.
- Leaving arrows without direction, protocol or meaning.
- Leaving out identity, DNS or the recovery path.
- Drawing a pretty picture with no addresses, names or tiers.
- Letting diagrams drift away from what is actually deployed.

### Key ideas

- Make several diagrams, each for one audience and one question. C4 gives levels of zoom; for cloud design, context, containers and a network view are usually enough.
- Show trust boundaries, data flows with direction, identity and region and zone placement.
- Label with real names, address ranges, tiers, protocols and ports so the diagram can be reviewed.
- Use one notation and the official icon sets, and date every diagram.
- Keep sources in Git, as text where possible, and check each diagram by tracing a requirement through it.

### Key terms

- **C4 model**: a way of drawing software at four levels of detail: context, containers, components and code.
- **Trust boundary**: a line where the level of trust changes.
- **Data flow**: the path and direction in which data moves.
- **Landing zone diagram**: a picture of management groups, subscriptions and policies.
- **Mermaid**: a text-based language that a viewer draws into a diagram.

## Lesson 4: Cost and risk estimates

A design that ignores money or risk is an academic exercise. When Contoso's finance director looks at your architecture, two questions come before any technical one: "What will it cost each month?" and "What could go wrong?" Leaders approve designs partly on those answers, and they trust an architect who gives honest, checkable ones. This lesson teaches you how to estimate the cost of a design, how to cost disaster recovery as a choice and not an afterthought, and how to record risks in a register so that every one has an owner.

### Estimating cost from the bottom up

The only reliable way to estimate a cloud bill is to build it resource by resource. Both big providers give you a tool for this: the **Azure Pricing Calculator** and the **AWS Pricing Calculator**. You add each item in your design, such as the virtual machines, the database, storage, the firewall, the monitoring and the backup, pick the region and size, and the tool produces a monthly figure that you can save and share. Because prices differ between regions and change over time, write the date and the region next to the result.

The calculator only knows what you tell it, so the usual error is leaving something out. Costs that often get missed are **egress**, which is data leaving the provider's network and is generally charged; logs ingested into a service such as Log Analytics or CloudWatch, which are billed by volume and can grow faster than anyone expects; backups and replication to a second region; network components such as firewalls and gateways that carry a fixed monthly fee whether or not traffic flows; support plans; software licences; and the people needed to run it all. For Contoso, whose logs come from hundreds of virtual machines, monitoring is a good example of a line that looks small on day one and large on day ninety.

### Give a range, not a single number

An estimate is a forecast, and a forecast has uncertainty. A single figure such as 9,150 euros claims a precision you do not have, and when the real bill is 11,000 it looks like a mistake. Give a **low, expected and high** figure instead, and say what drives each one: "the high case assumes a sales event every month". The range also helps the finance director plan, because the high figure is the one that must fit inside the 25,000 euro budget.

Use the same method to compare options. Pay-as-you-go pricing is the most flexible and usually the most expensive per hour; **reservations** and **savings plans** lower the price in return for committing to use something for one or three years. Compare the cost of the first year with the cost of the third, because a commitment that looks risky in year one can be clearly worthwhile later. Keep the spreadsheet or the saved calculator link in the repository next to the ADRs, so the estimate can be updated when a decision changes.

### Costing disaster recovery as a choice

Disaster recovery is not free, and it is the part of the estimate most likely to be forgotten. Microsoft's reliability guidance describes the main strategies, from cheapest and slowest to most expensive and fastest. **Backup and restore** keeps only backups, and rebuilds everything after a disaster. **Cold standby** has the second region's infrastructure defined but stopped, and starts it when needed. **Warm standby** keeps a smaller copy running in the second region that can scale up quickly. **Active-active** runs full copies in several regions at once, all serving users.

Each option meets a different RTO and RPO and costs a different amount. Put the options in a table with their monthly cost and the recovery targets they can meet, and let the stakeholders choose. This is where the numbers from lesson 1 pay off. Contoso's checkout needs an RTO of one hour and an RPO of 15 minutes, which points towards warm standby for the checkout. The internal tools, with an 8-hour RTO, can use backup and restore at a fraction of the cost. Microsoft makes the same point: over-engineering low-impact services wastes money, and under-preparing high-impact ones risks serious consequences.

### Recording risk in a register

A **risk register** is a table of things that could go wrong. Each row has a description, a **likelihood** and an **impact**, a **response** and an **owner**. A simple scoring method rates likelihood and impact from 1 to 5 and multiplies them, so a risk that is likely (4) and moderately bad (3) scores 12. The scores do not need to be precise. Their job is to rank the risks so you spend effort on the biggest ones.

There are four possible responses. You can **mitigate** a risk by reducing it, **accept** it, **transfer** it, for example with insurance or by buying a managed service, or **avoid** it by changing the design. Cover several kinds of risk, not just technical ones: a single firewall (technical), a leaked automation key (security), a six-person team that cannot cover all night (operational), a runaway bill from a forgotten test environment (financial), and the migration finishing after the lease ends (delivery). After mitigation, some **residual risk** remains. Get a named owner to accept it in writing. A risk nobody has accepted is unfinished work.

### In practice

This is an extract of Contoso's estimate. The figures are made up for practice. In a real estimate, every line comes from the calculator:

```text
Item                               Monthly (EUR, expected)   Notes
Web tier: 3 x D4s v5 VMs (3 zones)  ~ 800   1-year reservation would lower this
Azure SQL, zone redundant           ~ 1,400
Azure Firewall Standard + data      ~ 1,100
Front Door + WAF                    ~ 450
Backup and DR replication           ~ 700
Log Analytics (60 GB/day)           ~ 4,600  review log sources; cut noisy tables
Support plan                        ~ 100
Total expected                      ~ 9,150 (range 7,500 - 13,000)
Estimate date and region: 2026-12, West Europe. Figures illustrative: confirm in the calculator.
```

Look at what the table tells you. Logging is the largest line, bigger than the whole web tier, so that is where the first review should look. The total is well inside the 25,000 euro budget, which leaves room for the DR choices. And the notes say what could lower the price.

Here is a matching extract of the risk register:

```text
ID  Risk                          Likelihood  Impact  Score  Response                        Owner
R1  Single region outage          2           5       10     Warm standby in North Europe    Cloud lead
R2  Leaked automation credential  3           4       12     Managed identities, JIT access  Security
R3  Budget overrun from logs      4           3       12     Budget alerts, table plans      FinOps
R4  Migration misses lease end    3           5       15     Phase plan, extend lease option Project manager
```

R4 scores highest, so it gets attention first, even though it is not a technical risk. After you deploy, set budgets and alerts on the subscriptions, and compare the first month's real cost with the estimate. The gap shows which assumption was wrong.

### Common mistakes

- Giving a single exact figure that implies precision you do not have.
- Forgetting data transfer, logging and backup costs.
- Pricing production but not disaster recovery, test environments or support.
- Keeping a risk register with only technical risks, or with no owners.
- Treating the estimate as final and never comparing it with actual spend.

### Key ideas

- Estimate bottom-up with the provider's pricing calculator, resource by resource, and note the date and region.
- Watch for hidden costs: egress, logs, backups and replication, fixed-fee gateways, support and people.
- Give a low, expected and high figure, and say what drives each.
- Cost each disaster recovery strategy and match it to the RTO and RPO it can meet.
- A risk register ranks risks by likelihood and impact, gives a response and an owner, and records residual risk.

### Key terms

- **Pricing calculator**: the provider's tool for estimating the cost of a design.
- **Egress**: data leaving the cloud provider's network, often charged.
- **Reservation**: a discount for committing to use a resource for one or three years.
- **Risk register**: a table of risks, scores, responses and owners.
- **Residual risk**: the risk left after mitigations.

## Lesson 5: Presenting and defending trade-offs

You have requirements, decision records, diagrams, a cost estimate and a risk register. None of it matters until the people who must approve the design understand it and trust you to deliver it. Presenting is part of the architect's job, and it is a skill with a method. Every architecture is a set of trade-offs, and your task in the room is to show that you chose them knowingly and can explain them to people with different worries. This lesson shows how to structure a presentation, how to talk about weaknesses without losing trust, and how to handle hard questions.

### Know who is in the room

Different people listen for different things. At Contoso, the finance director wants the cost and what happens if the estimate is wrong. The security lead wants controls, ownership and how failure is handled. The sales director wants to know that checkout stays up during sales. The engineers want details of the network and the platform. You cannot give all of them a full answer at once, so prepare one short version for the whole room and be ready to go deeper where someone asks. A useful test before the meeting: for each person, write down the one question they will ask, and check that your material answers it.

### A structure that works

A clear order keeps the room with you. Start with the **problem and the requirements**, in about two minutes, using the numbers the stakeholders already agreed. Then show **the design** in one diagram and its main decisions. Then the **key trade-offs**: what you chose and what you gave up. Then **cost and risk**, then the **plan and next steps**, and then questions. Leave time for questions. If they are all at the end, you can also pause for them in the middle.

### Lead with the decision

State the decision first and the reason second. "We recommend a warm standby in North Europe. It meets the one-hour recovery target for about 700 euros a month, where active-active would cost about three times as much." In that sentence the listener learns the answer, the justification and the alternative in under ten seconds. The reverse order, ten minutes of background followed by the answer, makes the audience wait and invites them to guess wrongly in the meantime. Leading with the decision also protects you from running out of time: if the meeting is cut short, the room has still heard what you recommend and why. Follow the recommendation with the one or two alternatives you rejected, so nobody has to ask whether you considered them.

### Be honest about trade-offs

A design that claims no weaknesses loses trust, because everyone in the room knows it is not true. Say what your design does not do. "This design survives the loss of a zone or a whole region. It does not protect against a bad deployment that damages the data in both regions. That is covered by our change process and by backups." This is stronger than silence. It shows you have thought about the failure, it points to where the risk is handled, and it prevents an awkward moment when someone else raises it.

Back each claim with **evidence**: the requirement, the ADR, the calculator estimate, the test result. "We tested the failover in a game day and it took 38 minutes" is a far better answer than "it should work", because a test is a fact and a hope is not. The same applies to cost. Show the estimate and its range, not a feeling that it is about right.

### Answering hard questions

Questions are not attacks. They show where the audience is unsure, and answering them well is how trust is built. Listen to the whole question before you answer. Restate it in your own words, so you answer the question that was asked and the asker knows they were heard. Answer briefly. If you do not know, say so, and promise a specific time by which you will find out. Bluffing is the quickest way to lose a room, because one wrong answer makes the audience doubt the correct ones.

When someone challenges a decision, a good reply is: "What would need to be true for you to choose differently?" It turns an argument into information. Often the answer exposes a requirement you missed or an assumption that has changed, which is useful to learn before the build starts. It is not a defeat. It also helps to invite objections early, in a review a week before the final meeting, so nobody meets the design for the first time on the day it is decided.

### Close with decisions and next steps

Be clear about what is decided, what is still open, and what you need from the audience: a budget, an approval, a named owner or a date. Then finish with the next 30, 60 and 90 days, so the design turns into work: build the first landing zone, migrate a pilot workload, run the first failover game day. People approve plans they can picture starting on Monday. Name an owner for each step, because a task with no owner rarely starts. If the audience has to make a decision before work can begin, such as approving the budget or the lease extension, say it plainly and give the date by which you need it, so a delay is a visible choice and not a silent one.

### In practice

A seven-part outline gives a ten-minute presentation to the Contoso leadership:

```text
1. Goal and key requirements (SLO, RTO, RPO, budget, deadline)
2. The design in one diagram
3. Three key decisions with the alternatives rejected
4. What it costs (expected and range) and what it does not cover
5. Top five risks and the owners
6. Plan for 30, 60 and 90 days
7. Decisions needed today
```

Rehearse out loud with colleagues who play a sceptical finance director, a security lead and a developer. Write down every question they ask. The good ones go on a backup slide or into the ADRs, because if three colleagues asked it, the real audience will too. After the meeting, record the outcome (approved, approved with changes, or deferred), send notes with owners and dates, and update the status of the affected ADRs. The record is what turns a good discussion into a decision the team can act on.

### Common mistakes

- Walking through every box on the diagram instead of explaining the decisions.
- Claiming the design has no risks or trade-offs.
- Becoming defensive when someone challenges a decision.
- Bluffing an answer instead of saying "I will find out by Friday".
- Leaving the meeting without a clear decision, owner and next step.

### Key ideas

- Know what each person in the room cares about, and prepare a short version with detail in reserve.
- Follow a clear structure: requirements, design, trade-offs, cost and risk, plan, questions.
- Lead with the decision, then the reason.
- Say honestly what the design does not do, and back every claim with evidence such as a test result.
- Handle questions calmly: restate, answer briefly, never bluff, and ask what would need to be true for someone to choose differently.
- End with what is decided, what is open, what you need, and the next 30, 60 and 90 days.

### Key terms

- **Trade-off**: a deliberate choice that gains one thing and gives up another.
- **Stakeholder**: a person with an interest in or authority over the outcome.
- **Evidence**: tests, numbers and records that support a claim.
- **Game day**: a planned exercise in which a team practises a failure, such as a failover, to see how the system and the people respond.
- **Next steps**: the concrete actions, owners and dates that follow a decision.
