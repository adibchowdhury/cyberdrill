# Module 76: Capstone: Design and Defend an Architecture

This is the last module of the path. You have learned the parts: accounts, identity, networks, compute, storage, monitoring, automation, security, cost and operations. A senior cloud role asks you to put them together, make choices when there is no perfect answer, and explain those choices to people who will question them. In this capstone you design a landing zone, network and disaster recovery plan for a fictional company, put numbers on it, and present it. The module teaches the method: gather requirements, record decisions, draw the design, estimate cost and risk, then defend the trade-offs.

## Lesson 1: Gathering requirements and constraints

Every architecture is an answer to a question, and a design is only good relative to the question it answers. A cloud architect who is handed a vague request and starts drawing boxes will produce something that looks professional and fits nobody's needs. This lesson teaches the step that comes before any drawing: finding out what the system must do, how well it must do it, what limits you cannot change and what you are only assuming. By the end you should be able to turn a conversation with a business into a short, measurable requirements document that other people can check your design against.

To make this concrete, the whole module follows one fictional company, Contoso Retail. It has 600 staff, a customer web shop, a stock system, about 4 TB of data and customers across Europe. Card payments go through an outside payment provider. A six-person IT team runs everything today from a rented data centre whose lease ends in twelve months. The company can spend about 25,000 euros a month on the cloud. Your job across the five lessons is to design where this company goes next and to defend that design.

### Two kinds of requirement

Start by separating what a system does from how well it does it. A **functional requirement** describes behaviour: customers can place an order, staff can look up how many units of a product are in the warehouse, a refund can be issued. These are usually easy to collect, because people describe their work naturally. A **non-functional requirement** describes a quality of that behaviour: how available the shop must be, how fast a page must load, who may see customer addresses, how quickly everything must be back after a disaster, and how much it may cost.

The distinction matters because the two kinds drive different decisions. Two companies can run the same web shop, with identical functional requirements, and need completely different architectures. One is a hobby business that can tolerate a day of downtime. The other loses thousands of euros for every hour its checkout is unavailable. The functions are the same, but the second company needs several copies of everything in separate buildings, and the first does not. Most of the expensive and difficult choices in a cloud design, such as how many regions to use or whether to replicate a database, come from the non-functional requirements. If you only gather the functional ones, you have not yet learned what you are really being asked to build.

### Making requirements measurable

A requirement you cannot test is a wish. "The shop must be highly available" sounds reasonable, but two people will read it differently, and nobody can ever say whether it was met. Compare it with this: "Checkout must be available 99.9% of each month, an outage must be fixed within one hour, and at most fifteen minutes of orders may be lost." Now there are numbers to design for and to check later.

Those three numbers have names you met in earlier modules. The first is a **service level objective (SLO)**, the target for how often a service works. The second is the **recovery time objective (RTO)**, the longest outage the business will accept. The third is the **recovery point objective (RPO)**, the most data, measured in time, that the business will accept losing. Microsoft's Well-Architected Framework guidance on reliability targets makes the same point: the business stakeholders state the broad requirement, the technical experts assess whether it is realistic, and both agree on a target before the design starts.

It helps to know what an availability percentage means in time. A month of about 43,800 minutes at 99.9% allows roughly 44 minutes of downtime. At 99.99% it allows about four minutes. Each extra nine usually costs much more, because it demands more copies and more automation. When a stakeholder asks for "four nines", you can respond with the figure in minutes and the extra cost, and let them decide whether it is worth it. That is a much better conversation than arguing about adjectives.

For Contoso, different parts of the business deserve different targets. Checkout earns money every minute, so it gets a strict target. The internal tool the HR team uses to record leave can be down for a working day without harm. Setting one blanket target for everything would either overspend on the leave tool or underprotect the shop.

### Constraints and assumptions

Requirements describe what you want. **Constraints** describe what you have no say in. Contoso's lease ends in twelve months, which is a deadline. Its budget is about 25,000 euros a month, which is a ceiling. The IT team has six people who know Windows and Linux well and have never run Kubernetes, which limits how exotic the design can be. Customer data must stay in the European Union, which is a **data residency** rule and limits the regions you may choose. The office already has a VPN, and the stock system talks to a warehouse scanner that cannot be changed, which are existing systems to connect to. Regulation also constrains you: if the company handles card data itself, the PCI DSS security standard applies, which is why Contoso hands card entry to a payment provider.

An **assumption** is different again: it is something you believe but have not confirmed. "Sales events bring three times the normal traffic" is an assumption until someone checks last year's figures. Assumptions are dangerous because they are invisible. A design built on an unstated assumption fails the first time reality disagrees. The remedy is to write every assumption down, say who will confirm it, and say what changes in the design if it turns out to be wrong.

### Asking the questions that find requirements

Stakeholders rarely volunteer requirements in the form you need. You find them by asking. Ask who the users are, where they are and how many there might be next year. Ask what happens to the business if the system is down for an hour, and for a whole day, and who notices first. Ask which data is sensitive and which laws apply to it. Ask who will support the system at night and what skills they have. Ask what the monthly budget is, and what exists today that the new system must work with. Ask which requirements are **must have** and which are **nice to have**, because a list where everything is a must cannot be traded off, and trade-offs are what architecture is made of.

Write the answers in one short requirements document and have the stakeholders agree to it before you design. Expect to revisit it. When your design work shows that a requirement is very expensive, go back and show the business the price. They may relax the requirement, and that is a normal and healthy outcome.

### In practice

A requirements summary for Contoso, short enough to fit on one page and specific enough to design from:

```text
Business goal: Move the web shop and stock system to Azure before the data centre lease ends (12 months).
Availability: 99.9% for checkout; internal systems 99.5%.
Recovery: RTO 1 hour, RPO 15 minutes for orders; RTO 8 hours, RPO 24 hours for internal tools.
Security and compliance: Card data stays with the payment provider; personal data stays in the EU; MFA for all staff.
Scale: 200 orders per minute at peak, 3 times that during sales.
Constraints: 6-person IT team; budget about 25,000 EUR a month; Windows and Linux workloads; existing office VPN.
Assumption: Sales traffic stays under 700 orders per minute. Owner: sales director. Confirm by January.
```

Turn each requirement into a test you can run later. The recovery target becomes a failover drill, the availability target becomes an alert and a monthly report, and the data residency rule becomes an Azure Policy that denies resources outside allowed regions. A requirement with no way to check it will be forgotten.

Keep a list of open questions beside the document, each with a name and a date. "What is the peak order rate during a sale?" next to "sales director, by 15 January" is useful. An unowned question is not.

### Common mistakes

- Starting to draw boxes before the availability and recovery targets are known.
- Writing requirements that nobody can test, such as "fast" or "secure".
- Ignoring constraints like team skills and budget, then proposing a design the team cannot run.
- Leaving assumptions unwritten, so they surface after the design is approved.
- Treating the first list as final instead of going back to the business with costs.

### Key ideas

- Functional requirements say what the system does. Non-functional requirements say how well, and they drive most architecture decisions.
- A usable requirement is measurable: an SLO, an RTO and an RPO give you numbers to design and test against.
- Constraints are fixed limits. Assumptions are unconfirmed beliefs and must be written down with an owner.
- Ask about users, downtime cost, sensitive data, support skills, budget and existing systems, and separate must have from nice to have.
- Agree one short requirements document with the stakeholders before designing.

### Key terms

- **Functional requirement**: a description of something the system must do.
- **Non-functional requirement**: a quality the system must have, such as availability, security or cost.
- **SLO**: a service level objective, the target for how often a service works.
- **RTO**: recovery time objective, the longest outage the business accepts.
- **RPO**: recovery point objective, the most data, measured in time, the business accepts losing.
- **Constraint**: a limit on the design that you cannot change.
- **Assumption**: something believed true but not confirmed.
- **Data residency**: a rule that data must be stored in a certain country or region.

## Lesson 2: Writing architecture decision records

A design is not one decision but hundreds, made over weeks, by several people, for reasons that feel obvious at the time. A year later the team has changed, a new engineer asks why the shop sits behind a firewall in a separate network, and nobody remembers. Someone proposes removing it to save money and breaks the audit trail the company promised its auditors. An **architecture decision record (ADR)** prevents this. It is a short document that captures one important decision, the situation that led to it, the alternatives that were rejected and what the decision costs. After this lesson you should be able to write one and know which decisions deserve it.

Microsoft's Well-Architected Framework describes the ADR as one of the most important deliverables of a solution architect, because an architecture is the accumulation of its decisions. The record is what lets a later team judge whether a decision still applies when circumstances change.

### Which decisions deserve a record

Writing an ADR takes time, so be selective. Record a decision when it affects the structure of the system, a key quality such as availability or security, or when it is hard and expensive to reverse. Choosing the Azure region is an ADR, because moving later means moving data. Choosing hub-and-spoke instead of a flat network is an ADR. Choosing between App Service, virtual machines and Kubernetes is an ADR, and so is how staff identities are managed and which database engine holds orders. Choosing the name of a storage account is not. If a decision can be changed in an afternoon with no consequences, a note in the pull request is enough.

For Contoso, a sensible set is about six to ten records: the landing zone and subscription layout, identity and access, the network design, the compute platform, data and backup, disaster recovery, monitoring, and cost control. Each corresponds to a major area you studied in this path, and each has real alternatives.

### The parts of a record

A widely used layout comes from Michael Nygard, who proposed short records with a handful of fixed headings. The **title** names the decision in a phrase, for example "Use a hub-and-spoke network with a single hub firewall". The **status** says where it stands: proposed, accepted or superseded, the three states Microsoft's guidance lists. The **context** describes the forces behind the decision: the requirements, the constraints and the facts that make it a real choice. The **decision** states what you chose, in a sentence or two. The **consequences** list what becomes easier, what becomes harder and what new risks appear.

Add one more section, which Nygard's original leaves implicit: the **options considered**. A decision with no alternatives is probably not a decision at all. Listing the options, and the reason each lost, shows the reader that the choice was weighed and spares the next person from proposing the idea you already rejected. Be honest in the consequences. The Microsoft guidance warns against hiding consequences, intentionally or by accident, because a record that reads as pure benefit is not trusted.

### Linking decisions to requirements

The strongest reason a record can give is a requirement from lesson 1. "We chose a zone-redundant database because the checkout RTO is one hour and the RPO is fifteen minutes" can be checked: if the requirement changes, so can the decision. "It is best practice" cannot be checked, and it ends the discussion without answering it. Give each requirement a short identifier, such as R3, and cite it in the record. When someone later asks why a decision exists, you can follow the line back to a business need. If you cannot find a requirement behind a decision, that is useful information too: either the requirement is missing from your document or the decision is not needed.

The five pillars of the Azure Well-Architected Framework, reliability, security, cost optimization, operational excellence and performance efficiency, make a good checklist for finding which decisions you still owe. AWS adds a sixth pillar, sustainability. Walk through the pillars for your design and ask for each one: have I made a decision that is expensive to reverse, and is it written down?

### Keeping records honest over time

An ADR is a history, not a living manual. Microsoft's guidance calls it an append-only log: do not go back and edit an old entry. If circumstances change and you reverse a decision, write a new record that says what changed, and mark the old one superseded by the new one. The trail is the value: a reader can see that the team first chose a flat network, learned that audits needed central logs, and moved to hub-and-spoke, and why.

Keep records short, about a page, in plain text, in the same Git repository as the infrastructure code. Number them in order, review them in a pull request, and treat the review conversation as the discussion of the decision. A record that lives in a forgotten shared drive is lost within a year. When the decision is large, link to a longer design document for the detail, but the record itself must make sense without it.

### In practice

A sample record for Contoso. Read how it ties the choice to requirements and admits the downside:

```markdown
# ADR-004: Use a hub-and-spoke network with a single hub firewall

Status: Accepted (2026-12-18)

## Context
Contoso needs separate networks for the web shop, the stock system and shared services.
All outbound traffic must be inspected (R3) and logged for audit (R7). The IT team has six people.
Peak firewall throughput is estimated at 2 Gbps.

## Options considered
1. Flat network with network security groups only. Simple, but no central inspection and hard to audit.
2. Hub-and-spoke with Azure Firewall in the hub. Central rules and logs. Adds a fixed monthly charge plus data processing.
3. Virtual WAN. Suited to many branches. More than we need for one region and one office.

## Decision
Use hub-and-spoke with Azure Firewall Standard in the hub and one spoke per workload.

## Consequences
- Easier: one place for outbound rules, logs and DNS.
- Harder: user-defined routes must be kept correct in every spoke.
- Risk: a firewall outage affects every spoke. Mitigation: deploy it zone-redundant.
```

Create a `docs/adr/` folder with a template file, so every new record starts from the same shape and the cost of writing one stays low. Write each record when the decision is made, while the reasons are fresh, and not at the end of the project from memory.

### Common mistakes

- Recording a decision with no alternatives or reasons, so it reads as an announcement.
- Writing records after the work is finished, from memory.
- Producing long essays that nobody reads.
- Editing old records instead of superseding them, which destroys the history.
- Writing records for trivial choices and none for the costly, hard-to-reverse ones.

### Key ideas

- An ADR records one significant decision with its context, the options considered, the choice and its consequences.
- Record decisions that shape the structure, affect key qualities or are hard to reverse.
- Tie each decision to a numbered requirement so it can be re-examined when the requirement changes.
- ADRs are append-only: supersede, never rewrite. Keep them short, numbered and in Git.
- Use the Well-Architected pillars as a checklist for decisions you still owe.

### Key terms

- **ADR**: an architecture decision record, a short document about one design decision.
- **Context**: the situation, requirements and constraints behind a decision.
- **Status**: where a record stands, such as proposed, accepted or superseded.
- **Superseded**: replaced by a newer decision that is recorded separately.
- **Consequences**: what the decision makes easier, harder or riskier.
- **Trade-off**: giving up one benefit to gain another.

## Lesson 3: Diagramming the design

A written decision explains why. A diagram shows what, on one page, in a form a manager, a security reviewer and a new engineer can each read in a minute. Drawing is also a test of your own thinking: gaps that hide in paragraphs show up as an arrow that goes nowhere. This lesson teaches how to draw a cloud design so that it can be reviewed, which means choosing what to show, labelling it with real values and keeping it correct over time. By the end you should be able to produce the set of diagrams Contoso's design needs and know what each one is for.

### One diagram per question

The most common failure is a single enormous diagram that tries to show everything: accounts, networks, servers, data flows, backups and people. It answers no question well, and nobody reads it. Instead, make several diagrams, each for one audience and one question. The **C4 model**, created by Simon Brown, is a popular way to think about this. It describes software at four levels of zoom: the **context** level shows your system as one box among the people and other systems around it, the **container** level opens the box to show the main applications and data stores, the **component** level opens one container, and the **code** level goes down to classes. For a cloud design, the first two levels plus a network view are usually enough.

For the Contoso capstone, four diagrams cover the questions reviewers will ask. A **landing zone diagram** shows management groups, subscriptions and the policies applied to them, and answers "how is the environment organised and governed?". A **network diagram** shows the hub and spoke virtual networks, address ranges, the firewall, the VPN to the office and DNS, and answers "how does traffic move and what controls it?". A **request flow** follows one customer order from browser to database and back, and answers "what happens when someone buys something?". A **recovery diagram** shows the primary and secondary regions, how data is copied between them and how traffic fails over, and answers "what happens when a region is lost?".

### What a diagram must show

Boxes alone do not make a diagram useful. Decide what the reader needs and make sure it is visible. First, **trust boundaries**: the lines where the level of trust changes, such as between the internet and your network, between the web tier and the database, or between your team's subscription and a platform team's. Most security reviews are, at heart, a walk across these lines asking what is checked when something crosses. Second, **data flows with direction**: an arrow from the web tier to the database means something different from the reverse, and an arrow with no label cannot be reviewed. Put the protocol and port on it, for example HTTPS on 443 or SQL on 1433. Third, **identity**: which service or person authenticates to which, and with what, such as a managed identity (a credential the platform handles for an Azure resource) reading from a key vault. Fourth, **placement**: which region and which availability zones each component occupies, because that is what decides how the design survives failure.

Label with real names and numbers. A box that says "web servers" invites questions. A box that says "Web tier, 3 VMs, one per zone, West Europe" answers them. Address ranges such as 10.10.0.0/16 for the web spoke and 10.20.0.0/16 for the stock spoke let a reviewer check that nothing overlaps with the office network, and a mistake like an overlap is exactly the kind of fault a diagram is supposed to catch.

### Consistency and tools

Readers should never have to guess what a shape means. Use one shape for one kind of thing, add a small legend, and use the official icon sets that Microsoft and AWS publish, so that people recognise a firewall or a database at a glance. Do not mix several styles in one set of diagrams.

Choose tools that suit how you work. Diagram tools such as draw.io (diagrams.net) and Microsoft Visio are common for network and landing zone drawings. Text-based tools such as Mermaid generate a picture from a few lines of text, which has a real advantage: the source can live in Git next to the infrastructure code, and a change to the diagram shows up in a pull request like any other change. Whichever you use, keep the editable source file and not only an exported image, and put the date and a version on the diagram. A diagram that no longer matches what is deployed is worse than none, because people trust it.

### Checking a diagram against the requirements

A diagram is finished when it survives a test, not when it looks neat. Take a requirement from lesson 1 and trace it on the page. If the requirement says all outbound traffic is inspected, follow an arrow from the web tier to the internet. It should pass through the firewall. If it does not, either the diagram or the design has a gap. Do the same for the recovery target: find where the second copy of the data lives and how the traffic reaches it. Doing this for three or four requirements finds most problems before anyone builds anything.

### In practice

A Mermaid sketch of Contoso's hub-and-spoke network. Mermaid is a text language that tools such as GitHub render as a picture. Follow the traffic: customers arrive through Front Door and its web application firewall, reach the web tier in its spoke, and anything leaving for the internet is sent through the firewall in the hub:

```text
flowchart LR
  Internet --> FD[Front Door + WAF]
  FD --> AppGw[Application Gateway]
  subgraph Hub[Hub VNet 10.0.0.0/16]
    FW[Azure Firewall]
    VPN[VPN Gateway]
  end
  subgraph SpokeWeb[Web spoke 10.10.0.0/16]
    AppGw --> Web[Web tier, 3 zones]
    Web --> SQL[(Azure SQL, zone redundant)]
  end
  subgraph SpokeStock[Stock spoke 10.20.0.0/16]
    StockApp[Stock app]
  end
  Web --> FW
  StockApp --> FW
  FW --> Internet
  VPN --- Office[Office network 192.168.0.0/16]
```

Keep the diagram source in `docs/diagrams/` and export a PNG or SVG for slides. When you change the network, change the source in the same pull request as the infrastructure code, so the two cannot drift apart. In reviews, ask the reader to name one thing the diagram shows that the text did not, and one thing it leaves out.

### Common mistakes

- Drawing one huge diagram that no audience can read.
- Using arrows with no direction, protocol or meaning.
- Leaving out identity, DNS or the recovery path.
- Drawing pictures with no address ranges, names or SKUs, so nothing can be checked.
- Letting diagrams go out of date after the first change.

### Key ideas

- Make several diagrams, each for one audience and one question, rather than one diagram of everything.
- The C4 model zooms from context to containers to components to code. For cloud design, context, containers and a network view usually suffice.
- Show trust boundaries, directed and labelled data flows, identity and region and zone placement.
- Use real names, address ranges and ports, a consistent notation and a legend.
- Keep the source in Git, version it, and check each diagram by tracing requirements through it.

### Key terms

- **C4 model**: a way to describe software at four levels of detail: context, containers, components and code.
- **Trust boundary**: a line on a diagram where the level of trust changes.
- **Data flow**: the path and direction in which data moves between components.
- **Landing zone diagram**: a picture of management groups, subscriptions and the policies applied to them.
- **Mermaid**: a text language that renders diagrams, so the source can be kept and reviewed in Git.
- **Managed identity**: a credential that Azure manages for a resource, so no password is stored.

## Lesson 4: Cost and risk estimates

Leaders approve an architecture partly on two questions the diagram cannot answer: what will it cost, and what could go wrong? A design that ignores them is an exercise, not a proposal. This lesson shows how to estimate the monthly cost of a cloud design with the providers' calculators, how to include the costs people forget, how to put a price on different disaster recovery choices and how to record risks so they have owners. By the end you should be able to hand a finance director a range with its assumptions and a risk register they can question.

### Building a cost estimate bottom-up

Estimate cost by listing every resource in the design and pricing each one. Both providers offer a free tool for this: the Azure Pricing Calculator and the AWS Pricing Calculator. You add each service, choose the region, size and number of units, and the tool totals a monthly figure that you can save and share. Work through the design systematically: compute, storage, databases, networking, the firewall, monitoring, backup, support and licences. Walking the architecture diagram from lesson 3 box by box is a good way to avoid missing a resource.

Prices depend on region and change over time, so write down the region and the date on the estimate. Treat the calculator as the source of every number. Figures you remember from last year, or from a blog, are not good enough, and the figures in the examples of this lesson are made up to show the method.

### The costs that surprise people

The most common reason a real bill exceeds the estimate is that someone priced only the obvious virtual machines and database. Several costs hide in the corners. **Egress**, data leaving the provider's network to the internet or another region, is charged by volume. Logs are another: sending every log line to Log Analytics or CloudWatch is billed per gigabyte ingested, and a chatty application can cost more to monitor than to run. Backups and replication to a second region add storage and transfer charges. Some components, such as a firewall or a VPN gateway, bill a fixed monthly fee whether or not traffic flows. Support plans, software licences and non-production environments for testing all count. And the largest cost of many projects is people: the hours of the six-person team who must run it. The earlier cost modules covered these in detail, and this is where you apply them.

### Ranges, options and the price of recovery

A single number such as 6,350 euros suggests accuracy you do not have, because every estimate rests on assumptions about load. Give three figures instead: low, expected and high, and say what moves you between them. "High assumes a sales event every month" is an honest sentence.

Next, price the options. If you could pay for a one-year or three-year commitment, such as an Azure reservation or a savings plan, show the pay-as-you-go price and the committed price side by side, and the point at which the commitment pays for itself. Compare year one with year three, because migration costs fall away and savings grow.

Price disaster recovery explicitly, because it is the biggest lever. AWS's disaster recovery whitepaper describes four strategies, and they apply to any provider. **Backup and restore** keeps backups in another region and rebuilds from them after a disaster. It is the cheapest and the slowest. **Pilot light** keeps a minimal core, usually the replicated data, running in the second region, and starts the rest when needed. **Warm standby** runs a scaled-down but working copy that can take traffic quickly. **Multi-site active/active** runs full copies in more than one place serving users at the same time, which recovers fastest and costs the most. Each one can meet a certain RTO and RPO and no better, so tie them together: if the requirement is a one-hour RTO, backup and restore may be too slow, and the choice is between pilot light, warm standby and active/active. Then show the monthly price of each. A finance director can now decide whether the extra few hundred euros a month for warm standby is worth the shorter outage.

### Recording risk

Cost tells the audience what they will pay. A **risk register** tells them what might go wrong. It is a table with one row per risk, and each row has a description, the likelihood, the impact, a score, the response and an owner. A simple method is to rate likelihood and impact from 1 to 5 and multiply to rank the risks, so the biggest rise to the top. The scale is crude by design. Its purpose is to start a conversation about order of importance.

Be broad. A register of only technical risks misses most of what actually goes wrong. Include **technical** risks (a single firewall, a quota limit in a region), **security** risks (a leaked automation credential), **operational** risks (six people cannot cover round-the-clock support), **financial** risks (a forgotten test environment, or a log flood) and **delivery** risks (the migration finishing after the lease ends). For each, choose one of four responses. You can **mitigate** it, reducing its likelihood or impact. You can **accept** it knowingly. You can **transfer** it, for example with insurance or by buying a managed service. Or you can **avoid** it by dropping the activity that causes it.

After mitigation some risk remains. This **residual risk** must be accepted by a named person, in writing, because a risk with no accepting owner is simply unfinished work.

### In practice

An extract from the cost estimate for the Contoso design. These figures are invented for practice. In a real estimate each line comes from the calculator for your region, on a given date:

```text
Item                                  Monthly EUR (expected)   Notes
Web tier: 3 VMs across 3 zones         800                     1-year reservation would lower this
Azure SQL, zone redundant              1,400
Azure Firewall Standard + data         1,100                   fixed fee plus per-GB processing
Front Door + web application firewall  450
Backup and DR replication              700                     warm standby in a second region
Log Analytics (about 25 GB a day)      1,800                   review noisy tables before go-live
Support plan                           100
Total expected                         6,350                   range 5,000 to 9,500
Estimate: December 2026, West Europe. Illustrative figures only.
```

A matching risk register extract, with owners:

```text
ID  Risk                           Likelihood  Impact  Score  Response                          Owner
R1  Single region outage           2           5       10     Warm standby in North Europe      Cloud lead
R2  Leaked automation credential   3           4       12     Managed identities, JIT access    Security lead
R3  Log costs exceed budget        4           3       12     Budget alerts, table plans        FinOps
R4  Migration misses lease end     3           5       15     Phased plan; ask to extend lease  Project manager
```

After go-live, compare the first month's actual bill with the estimate, find the biggest difference and explain it. Set a budget alert on each subscription so that the difference is noticed in days and not at the end of the quarter.

### Common mistakes

- Giving one exact figure that implies a precision nobody has.
- Forgetting egress, logging, backup and fixed-fee components.
- Pricing production but not disaster recovery, test environments or support.
- Keeping a risk register of only technical risks, or without owners.
- Treating the estimate as final and never comparing it with real spend.

### Key ideas

- Estimate bottom-up with the provider's calculator, resource by resource, and record the region and the date.
- Hidden costs include egress, log ingestion, backups, replication, fixed-fee gateways, support and people.
- Give a low, expected and high range with what drives each, and compare commitment and pay-as-you-go options.
- Disaster recovery strategies trade cost against recovery speed: backup and restore, pilot light, warm standby, active/active.
- A risk register ranks risks, assigns a response and an owner, and records the residual risk someone accepts.

### Key terms

- **Pricing calculator**: the provider's tool for estimating the monthly cost of a design.
- **Egress**: data leaving the provider's network, usually charged by volume.
- **Pilot light**: a disaster recovery strategy that keeps only the core, such as replicated data, running in a second region.
- **Warm standby**: a scaled-down but working copy of the system running in a second region.
- **Risk register**: a table of risks with likelihood, impact, response and owner.
- **Residual risk**: the risk that remains after mitigation.

## Lesson 5: Presenting and defending trade-offs

You can have the right design and still lose the argument. Designs are approved by people with different worries: a finance director who watches the monthly bill, a security lead who looks for exposed data, an operations manager who will be paged at night and a developer who wants to ship. In this final lesson you learn to explain a design to that mixed audience and to answer hard questions calmly. The core idea is that every architecture is a set of trade-offs, and the skill is to show you chose them knowingly. By the end you should be able to plan a short presentation of the Contoso design and prepare for the challenges it will meet.

### Know who is in the room

Decide first who you are talking to and what each person needs from you. Executives want the business outcome, the cost, the risk and the date. Security and operations want to know which controls exist, who owns each one and how failures are handled. Engineers want details and may check them. You cannot satisfy all three in the same words, so prepare one short version that suits the whole room, with the detail ready behind it. A useful habit is to write the answer to the question "what do you need from this meeting?" before anything else. If you cannot say it in one sentence, such as "approval to start the landing zone build and a budget of 25,000 euros a month", the presentation is not ready.

### A structure that works

A clear order keeps a mixed audience with you. Open with the problem and the requirements in about two minutes, using the numbers from lesson 1: the recovery targets, the budget and the deadline. Show the design on one diagram and walk through the three or four decisions that matter most, not every box. Then present the trade-offs, the cost and risk, and the plan, and finish with the questions. People ask better questions once they have seen the whole picture.

Lead with the decision and follow with the reason. "We recommend a warm standby in North Europe. It meets the one-hour recovery target for a few hundred euros a month, where active/active would cost around three times as much" tells the audience where you are going. Starting with a long history of the options makes them wait for the answer, and they begin to guess it. The numbers should come from your own work: the requirement from the requirements document, the reasoning from the ADR, the price from the calculator.

### Saying what the design does not do

An honest list of weaknesses builds trust, and an empty list destroys it. Every experienced reviewer knows that no design is free of trade-offs, so one that claims to be perfect is either naive or hiding something. Say plainly what your choices give up. "This design survives the loss of a zone or of a whole region, but it does not protect against a bad deployment that is copied to both regions. That is covered by our change process and by backups." The sentence shows you thought about failure and know where the boundary of the design is.

Make each trade-off explicit as a pair: what you gain and what you pay. A hub firewall gains central inspection and pays with a shared dependency. A managed database gains less patching work and pays with less control. Warm standby gains a fast recovery and pays a monthly cost. When the reader can see both halves, they can disagree with the weighting but not accuse you of overlooking the cost.

### Evidence beats assertion

"It should work" is a weak answer. "We tested it, and it took 38 minutes" is a strong one. Wherever you can, link a claim to evidence: a requirement it satisfies, an ADR that records the decision, an estimate from the pricing calculator, or the result of a test such as a failover game day. If a claim has no evidence yet, say so and say when you will have it, for example "we will run the first failover test in week six of the pilot". That is not weakness. It shows that you separate what you know from what you expect.

### Handling questions and challenges

Challenges are the point of a review. Prepare for them by rehearsing out loud with colleagues who play the roles: a sceptical finance director, a security lead and a developer. Write down every question they ask, and add the good ones to a backup slide or to your ADRs.

In the room, listen to the whole question before you answer. Restate it in a few words to make sure you understood, answer the question that was asked and stop. If you do not know, say "I do not know, and I will find out and tell you by Friday", then do it. Bluffing is the quickest way to lose the room, because someone will check. When someone proposes an alternative, a useful reply is to ask what would have to be true for them to choose differently. Often the answer exposes a requirement you missed, such as a new regulation or a budget cut, which is information you needed. Treat it as a contribution, not a defeat.

Whenever you can, avoid meeting objections for the first time in the decision meeting. Hold a short review with the likely objectors beforehand, listen to them and change the design or the explanation as needed. A person whose concern was heard in the review is far more likely to support the design in the meeting.

### Ending with a decision

Finish by stating what is decided, what is still open and what you need from the audience: an approval, a budget, a named owner or a date. Then show the next thirty, sixty and ninety days, so the design becomes work: build the first landing zone, migrate a pilot workload, run the first failover game day. A presentation that ends with "any questions?" and then silence leaves nothing to do. One that ends with a decision, an owner and a date moves the project on.

After the meeting, write down the outcome (approved, approved with changes, or deferred), send the notes to everyone who attended and update the status of the ADRs. A decision that is not recorded will be remembered differently by each person.

### In practice

A one-page structure for the Contoso presentation. Each line is one slide or one section:

```text
1. Goal and key requirements: 99.9% checkout, RTO 1 hour, RPO 15 minutes, 25,000 EUR a month, 12-month deadline
2. The design in one diagram
3. Three key decisions, each with the alternative rejected and why
4. What it costs (expected and range) and what it does not cover
5. Top five risks and their owners
6. Plan for 30, 60 and 90 days
7. Decisions needed today
```

Rehearse it for ten minutes with a colleague who is told to be difficult. Typical challenges, and a prepared response, might be:

```text
Q: Why not run everything active/active across two regions?
A: It meets the targets but costs about three times as much as warm standby. The requirement is a one-hour RTO, which warm standby meets (ADR-006). We will revisit if the RTO drops to minutes.

Q: What if the single firewall fails?
A: It is deployed zone-redundant (ADR-004). A full firewall outage affects all spokes, which is listed as a risk with the cloud lead as owner.
```

Notice that each answer points to a decision record and admits the remaining risk. That is what a defended trade-off looks like.

### Common mistakes

- Walking through every box on the diagram instead of explaining the decisions.
- Claiming the design has no risks or trade-offs.
- Becoming defensive when someone challenges a choice.
- Inventing an answer instead of saying you will find out.
- Leaving the meeting with no clear decision, owner or next step.

### Key ideas

- Prepare for your audience: executives want outcome, cost, risk and date; security and operations want controls and ownership; engineers want detail.
- Structure the talk as requirements, design, key decisions, trade-offs, cost and risk, plan, then questions, and lead with the decision.
- State what the design does not do. Show each trade-off as what you gain and what you pay.
- Support claims with evidence such as ADRs, calculator estimates and test results.
- Rehearse, take objections early, never bluff, and end with decisions, owners and 30, 60 and 90-day steps.

### Key terms

- **Trade-off**: a deliberate choice that gains one thing and gives up another.
- **Stakeholder**: a person with an interest in, or authority over, the outcome.
- **Evidence**: tests, numbers and records that support a claim about the design.
- **Game day**: a planned exercise in which a failure is practised on purpose to test the system and the team.
- **Next steps**: the concrete actions, owners and dates that follow a decision.

