# Module 76: Capstone: Design and Defend an Architecture

This is the last module of the path. You have learned the parts: accounts, identity, networks, compute, storage, monitoring, automation, security, cost and operations. A senior cloud role asks you to put them together, make choices when there is no perfect answer, and explain those choices to people who will question them. In this capstone you design a landing zone, network and disaster recovery plan for a fictional company, put numbers on it, and present it. The module teaches the method: gather requirements, record decisions, draw the design, estimate cost and risk, then defend the trade-offs.

## Lesson 1: Gathering requirements and constraints

A design is only good relative to what it has to do. Most weak architectures come from skipping this step and designing for an imagined customer.

### Key ideas
- **Functional requirements** say what the system must do ("customers can place orders"). **Non-functional requirements** say how well: availability, performance, security, compliance, recovery and cost. Architecture is mostly decided by the non-functional ones.
- Make requirements **measurable**. "Highly available" is not a requirement. "99.9% monthly availability for checkout, recovery time of 1 hour and at most 15 minutes of data loss" is. These are your **SLO**, **RTO** and **RPO** (modules 46 and 50).
- **Constraints** are limits you did not choose: budget, deadline, team skills, existing contracts, data residency laws (data must stay in a country or region), regulatory frameworks (module 63), and systems you must connect to.
- **Assumptions** are things you believe but have not confirmed. Write them down, because a wrong assumption breaks the design later. "We assume peak load is 5 times the average" is testable. Mark each assumption with who will confirm it.
- Ask good questions: Who are the users and where are they? How many, and how fast might that grow? What happens to the business if it is down for an hour, a day? What data is sensitive? Who supports it at night? What is the budget per month? What already exists on premises?
- Separate **must have** from **nice to have**. If everything is a must, nothing can be traded off.
- Use a **scenario** for the capstone. A fictional example: Contoso Retail, 600 staff, a customer web shop, a stock system, 4 TB of data, customers in Europe, card payments through a third party, a 6-person IT team, a budget of around 25,000 euros a month in the cloud, and an on-premises datacentre lease ending in 12 months.
- Capture everything in one short **requirements document**, and get the stakeholders to agree on it before designing.

### In practice
- A requirements summary:

```text
Business goal: Move the web shop and stock system to Azure before the datacentre lease ends (12 months).
Availability: 99.9% for checkout; internal systems 99.5%.
Recovery: RTO 1 hour, RPO 15 minutes for orders; RTO 8 hours, RPO 24 hours for internal tools.
Security/compliance: Card data stays with the payment provider; personal data stays in the EU; MFA for all staff.
Scale: 200 orders per minute at peak, 3 times that during sales.
Constraints: 6-person IT team; budget about 25,000 EUR a month; Windows and Linux workloads; existing office VPN.
Assumptions: Sales traffic is under 700 orders per minute (owner: sales director).
```

- Turn each non-functional requirement into a **test** you can later check: a failover drill (module 70), an availability alert (module 48), a policy report (module 57).
- Keep a short list of **open questions** with owners and dates.

### Common mistakes
- Starting to draw boxes before knowing the availability and recovery targets.
- Vague requirements that nobody can test.
- Ignoring constraints such as team skills and budget, then proposing something nobody can run.
- Hidden assumptions that surface after the design is approved.
- Treating the first requirement list as final instead of revisiting it.

### Key terms
- **Non-functional requirement**: a quality the system must have, such as availability or security.
- **Constraint**: a limit imposed on the design that you cannot change.
- **Assumption**: something believed true but not confirmed.
- **Data residency**: a rule that data must be stored in a certain place.

## Lesson 2: Writing architecture decision records

An **architecture decision record (ADR)** is a short document that captures one important decision, the reasons and the alternatives. Months later, when someone asks "why did we do it this way?", the record answers.

### Key ideas
- Write an ADR for decisions that are expensive to reverse or that many people will ask about: which cloud region, single or multiple regions, hub-and-spoke or flat network, Kubernetes or App Service, which database, how identities are managed.
- A common format, popularised by Michael Nygard, has these parts: **Title**, **Status** (proposed, accepted, superseded), **Context** (the forces and requirements behind the decision), **Decision** (what we chose, in one or two sentences) and **Consequences** (what becomes easier, what becomes harder, new risks).
- Always record the **options considered** and why each was rejected. A decision with no alternatives is probably not a decision. It shows the reader that the choice was weighed.
- Tie each decision back to a **requirement** from lesson 1. "We chose zone-redundant SQL because the RTO is 1 hour and the RPO is 15 minutes" is a reason. "It is best practice" is not.
- ADRs are **immutable history**. If the decision changes, write a new ADR and mark the old one "superseded by ADR-012", rather than editing the old one, so the reasoning trail stays visible.
- Keep ADRs **short** (one page), in plain text in the same Git repository as the infrastructure code (modules 51 and 55), numbered in order, and reviewed with a pull request. The review is the discussion.
- Use the well-known frameworks as a checklist for what to decide: the Azure Well-Architected Framework pillars (reliability, security, cost optimization, operational excellence, performance efficiency) and the AWS version, which adds sustainability (module 69).

### In practice
- A sample ADR:

```markdown
# ADR-004: Use a hub-and-spoke network with a single hub firewall

Status: Accepted (2026-12-18)

## Context
Contoso needs separate networks for the web shop, stock system and shared services.
All outbound traffic must be inspected. The IT team has six people. Peak firewall throughput is about 2 Gbps.

## Options considered
1. Flat network with NSGs only: simple, but no central inspection and hard to audit.
2. Hub-and-spoke with Azure Firewall in the hub: central rules and logs; extra cost (about a fixed monthly charge plus data processing).
3. Virtual WAN: good for many branches; more than we need for one region and one office.

## Decision
Use hub-and-spoke with Azure Firewall Standard in the hub, with one spoke per workload.

## Consequences
- Easier: one place for outbound rules, logs and DNS.
- Harder: user-defined routes must be kept correct; the firewall is a shared dependency.
- Risk: firewall outage affects all spokes. Mitigation: zone-redundant deployment.
Linked requirements: R3 (inspect outbound traffic), R7 (audit).
```

- Create `docs/adr/` in the repository and a template file so every new ADR starts from the same shape.
- Aim for 6 to 10 ADRs in the capstone: landing zone and subscriptions, identity and access, network, compute platform, data and backup, disaster recovery, monitoring, and cost control.

### Common mistakes
- Writing the decision with no alternatives or reasons.
- Writing ADRs after the work is done, from memory.
- Long essays that nobody reads.
- Editing old ADRs instead of superseding them.
- Writing ADRs for trivial choices and none for the costly ones.

### Key terms
- **ADR**: a short record of one architecture decision, its reasons and its consequences.
- **Context**: the situation and requirements behind a decision.
- **Superseded**: replaced by a newer decision.
- **Trade-off**: giving up one benefit to gain another.

## Lesson 3: Diagramming the design

A diagram shows the shape of a system on one page. A good one lets a new engineer, a manager and a security reviewer each find what they need.

### Key ideas
- Make **several diagrams, each for one audience and one question**, instead of one diagram of everything. The **C4 model** is a popular approach with four levels: **context** (the system and the people and systems around it), **containers** (the main applications and data stores), **components** (parts inside one container) and code. For cloud design the first two levels, plus a network view, are usually enough.
- Useful diagram types for this capstone: a **landing zone** diagram (management groups, subscriptions and policies, module 58), a **network** diagram (hub, spokes, address ranges, firewall, VPN or ExpressRoute, DNS), a **request flow** (what happens when a customer places an order), and a **recovery** diagram (primary and secondary region, replication and failover paths).
- Show what matters: **trust boundaries** (where public meets private, where one team's responsibility ends), **data flows** with direction, **identity** (what authenticates to what), and **region and zone** placement.
- Label with **real names and numbers**: address ranges such as 10.10.0.0/16, SKUs, region names, and arrows with protocol and port (HTTPS 443). A diagram full of unlabeled boxes cannot be reviewed.
- Keep to a **consistent notation**: one shape for one kind of thing, a legend, and the official Azure or AWS icon sets so people recognise services. Do not mix several styles.
- Use **text-based diagrams** where you can, such as Mermaid, which render from plain text and can be kept in Git and reviewed like code. Tools such as draw.io (diagrams.net) and Microsoft Visio are common for network and landing zone drawings.
- Date and version every diagram, and keep it next to the ADRs. An out-of-date diagram is worse than none.

### In practice
- A Mermaid sketch of a hub-and-spoke network:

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

- Check each diagram against the requirements. Pick one requirement, such as "inspect outbound traffic", and trace it on the drawing. If you cannot, the diagram or the design is incomplete.
- Export diagrams to PNG or SVG for slides, but keep the source file in the repository.

### Common mistakes
- One huge diagram that nobody can read.
- Arrows with no direction, protocol or meaning.
- Leaving out identity, DNS or the recovery path.
- Pretty pictures with no addresses, names or SKUs.
- Diagrams that no longer match what is deployed.

### Key terms
- **C4 model**: a way to draw software at four levels of detail.
- **Trust boundary**: a line where the level of trust changes.
- **Data flow**: the path and direction in which data moves.
- **Landing zone diagram**: a picture of management groups, subscriptions and policies.

## Lesson 4: Cost and risk estimates

A design that ignores money or risk is an academic exercise. Leaders approve architectures partly on what they cost and what could go wrong.

### Key ideas
- **Estimate cost bottom-up** with the official calculators: the **Azure Pricing Calculator** and the **AWS Pricing Calculator**. Build the estimate resource by resource (compute, storage, database, network, firewall, monitoring, backup, support plan) and save and share it. Prices change by region and over time, so note the date and the region.
- Do not forget the **hidden costs**: outbound data transfer (egress), logs ingested into Log Analytics or CloudWatch, backups and replication to a second region, firewalls and gateways that charge a fixed monthly fee, premium support plans, licences, and the people to run it (module 65).
- Give a **range, not a single number**: low, expected and high, based on your assumptions about load. Say what drives each one ("high assumes a sales event every month").
- Compare **options**: pay-as-you-go versus **reservations** or **savings plans** (module 66), a smaller disaster recovery setup versus a full active-active, and the cost of running the design for the first year versus the third. Use the calculator or a spreadsheet and keep the model in the repository.
- **Estimate cost of the disaster recovery choice** explicitly. Backup and restore is cheapest and slowest, **pilot light** and **warm standby** cost more with faster recovery, and **active-active** costs the most with the shortest recovery. Link each option to the RTO and RPO it can meet (module 46).
- **Assess risk** with a **risk register**: a table of what could go wrong, how likely, how bad, what you will do (mitigate, accept, transfer or avoid) and who owns it. Score likelihood and impact on a simple 1 to 5 scale and multiply for a rank.
- Include different kinds of risk: **technical** (a single firewall, a quota limit), **security** (a leaked key), **operational** (a team of six cannot cover 24 hours), **financial** (a runaway bill from a test) and **delivery** (migration finishing after the lease ends).
- Record **residual risk**, what remains after mitigation, and get an owner to accept it in writing. Unaccepted risk is unfinished work.

### In practice
- An extract of a cost estimate:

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

These numbers are made up for practice. In a real estimate every line comes from the calculator.

- A risk register extract:

```text
ID  Risk                          Likelihood  Impact  Score  Response                        Owner
R1  Single region outage          2           5       10     Warm standby in North Europe    Cloud lead
R2  Leaked automation credential  3           4       12     Managed identities, JIT access  Security
R3  Budget overrun from logs      4           3       12     Budget alerts, table plans      FinOps
R4  Migration misses lease end    3           5       15     Phase plan, extend lease option Project manager
```

- Set budgets and alerts on the subscriptions so that the first month's actual cost is compared with the estimate.

### Common mistakes
- A single exact number that implies precision you do not have.
- Forgetting data transfer, logging and backup costs.
- Pricing the production design but not disaster recovery, test environments or support.
- A risk register with only technical risks, and with no owners.
- Treating the estimate as final and never comparing it with actual spend.

### Key terms
- **Pricing calculator**: the provider's tool for estimating the cost of a design.
- **Egress**: data leaving the cloud provider's network, often charged.
- **Risk register**: a table of risks, scores, responses and owners.
- **Residual risk**: the risk left after mitigations.

## Lesson 5: Presenting and defending trade-offs

The final skill is to explain your design to a mixed audience and answer tough questions without getting defensive. Every architecture is a set of trade-offs, and your job is to show you chose them knowingly.

### Key ideas
- **Know your audience**. Executives want the business outcome, cost, risk and timeline. Security and operations want controls, ownership and failure handling. Engineers want details. Prepare one short version and be ready to go deep.
- Use a clear structure: the **problem and requirements** (two minutes), the **proposed design** (a diagram and its main decisions), the **key trade-offs** (what you chose and gave up), **cost and risk**, the **plan and next steps**, then questions.
- **Lead with the decision**, then the reason: "We recommend a warm standby in North Europe. It meets the one-hour recovery target for about 700 euros a month, where active-active would cost about three times that." Do not make the audience wait for the answer.
- Present **trade-offs honestly**. Say what the design does not do: "This design survives a zone or a region failure, but it does not protect against a bad deployment. That is covered by our change process and backups." A design that claims no weaknesses loses trust.
- Link everything to **evidence**: the requirement, the ADR, the calculator estimate, the test result. When you can say "we tested the failover in a game day and it took 38 minutes" (module 70), the answer is stronger than "it should work".
- **Handle questions** well. Listen to the whole question, restate it, answer the question asked and be brief. If you do not know, say so and promise a time you will find out. Do not bluff. Invite objections early, in a review before the final meeting, rather than meeting them for the first time on the day.
- A useful reply to a challenge is: "What would need to be true for you to choose differently?" Often it exposes a requirement you missed, which is useful information, not a defeat.
- Be clear on what is **decided**, what is **open**, and what you **ask of the audience**: a budget, an approval, a named owner or a date.
- Finish with the **next 30, 60 and 90 days**, so the design turns into work: the first landing zone, the pilot migration, the first game day.

### In practice
- A one-page summary slide structure:

```text
1. Goal and key requirements (SLO, RTO, RPO, budget, deadline)
2. The design in one diagram
3. Three key decisions with the alternatives rejected
4. What it costs (expected and range) and what it does not cover
5. Top five risks and the owners
6. Plan for 30, 60 and 90 days
7. Decisions needed today
```

- Rehearse out loud with a colleague playing a sceptical finance director, a security lead and a developer. Write down the questions, and add the good ones to a backup slide or the ADRs.
- After the presentation, record the outcome (approved, approved with changes, deferred), send the notes and update the ADR statuses.

### Common mistakes
- Walking through every box on the diagram instead of the decisions.
- Claiming there are no risks or trade-offs.
- Getting defensive when someone challenges the design.
- Bluffing an answer instead of saying "I will find out".
- Leaving without a clear decision, owner and next step.

### Key terms
- **Trade-off**: a deliberate choice that gains one thing and gives up another.
- **Stakeholder**: a person with an interest in or authority over the outcome.
- **Evidence**: tests, numbers and records that support a claim.
- **Next steps**: the concrete actions, owners and dates that follow a decision.
