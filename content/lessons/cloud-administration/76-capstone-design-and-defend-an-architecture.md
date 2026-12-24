# Module 76: Capstone: Design and Defend an Architecture

This is the last module of the path. You have learned the parts: accounts, identity, networks, compute, storage, monitoring, automation, security, cost and operations. A senior cloud role asks you to put them together, make choices when there is no perfect answer, and explain those choices to people who will question them. In this capstone you design a landing zone, network and disaster recovery plan for a fictional company, put numbers on it, and present it. The module teaches the method: gather requirements, record decisions, draw the design, estimate cost and risk, then defend the trade-offs.

## Lesson 1: Gathering requirements and constraints

A client asks you, "Design our cloud." You open the portal and begin sketching virtual networks. Three weeks later you learn the shop must survive a data centre failure in under an hour, card data must never touch your systems, and the whole budget is a third of what your design costs. Everything you drew has to change. Most weak architectures start this way: the designer worked from an imagined customer instead of a real one. Gathering requirements is the step that prevents it, and it is the first thing a senior cloud role is judged on. By the end of this lesson you should be able to turn a vague brief into a short, measurable requirements document, with constraints and assumptions written down, that everyone involved has agreed to before you draw anything.

### Two kinds of requirement

**Functional requirements** say what the system must do: "customers can place orders", "staff can look up stock". **Non-functional requirements** say how well it must do it: availability, speed, security, compliance, recovery time and cost. It is the non-functional ones that mostly decide the architecture. A shop that can be down for a day is a simple design on one virtual machine. The same shop required to be available 99.9% of the time, across zones, with a one-hour recovery, is a different and more expensive design. Two systems with identical features can need completely different architectures.

### Make every requirement measurable

"Highly available" is a wish, not a requirement, because two people will read it differently and nobody can test it. A usable version reads: "99.9% monthly availability for checkout, recovery time of 1 hour and at most 15 minutes of data loss." Those are three terms you have met. The **SLO** is the availability target (module 50). The **RTO**, recovery time objective, is how long recovery may take, and the **RPO**, recovery point objective, is how much recent data you can afford to lose (module 46). Write each requirement so that, later, you could run a test that passes or fails: a failover drill, an availability alert, a policy report.

### Constraints: the limits you did not choose

A **constraint** is something that restricts the design and that you cannot change. Typical ones are the budget, the deadline, the skills of the team who will run it, existing contracts, systems you must connect to, **data residency** rules (data must stay in a country or region), and regulatory frameworks (module 63). Constraints are not obstacles to hide; they are inputs to the design. A beautiful architecture that a team of six cannot operate is a bad architecture for that team.

### Assumptions: what you believe but have not confirmed

An **assumption** is something you hold to be true without having confirmed it, such as "peak load is five times the average". Every design rests on some. The danger is not having assumptions but not knowing which ones you have. Write each down, and next to it write who will confirm it and by when. If the sales director says the sale peak is seven times the average, a design built on five is wrong, and you want to learn that in week one.

### Questions to ask

You rarely get requirements handed over. You find them by asking. Who are the users and where are they? How many are there now, and how fast might that grow? What happens to the business if the system is down for an hour, and for a day? Which data is sensitive or regulated? Who supports it at night? What is the monthly budget? What already exists on-premises and has to connect? Ask for numbers, and when people cannot give one, offer a range and let them react to it: "Would five minutes of lost orders be acceptable? An hour?"

### Must have and nice to have

Separate the two. If everything is a must, there is nothing to trade off when the budget meets the design. The tension between cost and the recovery target is the heart of most capstone decisions, and you can only resolve it if someone has said which of them gives way first. A simple way to get this out of people is to ask them to rank: "If we can afford only two of these three, which two?" For Contoso, the directors might say the checkout must stay fast and secure even if the internal stock reports are slower and recover more slowly. That single answer already shapes where the money goes.

### The scenario for this capstone

The capstone uses a fictional company, Contoso Retail: 600 staff, a customer web shop, a stock system, 4 TB of data, customers in Europe, card payments handled by a third party, a six-person IT team, a cloud budget of around 25,000 euros a month and an on-premises data centre lease that ends in 12 months. Write the answers into one short requirements document and get the stakeholders to agree before you design. A signed-off one-page document is far cheaper to change than a built network.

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

### Key ideas

- Functional requirements say what the system does. Non-functional requirements (availability, performance, security, compliance, recovery, cost) mostly decide the architecture.
- Make requirements measurable using SLO, RTO and RPO, so each can later be tested.
- Constraints are limits you cannot change, and assumptions are unconfirmed beliefs that need an owner and a date.
- Ask concrete questions about users, growth, downtime, sensitive data, support and budget, and separate must-haves from nice-to-haves.
- Record everything in one short requirements document and get it agreed before designing.

### Key terms
- **Non-functional requirement**: a quality the system must have, such as availability or security.
- **Constraint**: a limit imposed on the design that you cannot change.
- **Assumption**: something believed true but not confirmed.
- **Data residency**: a rule that data must be stored in a certain place.

## Lesson 2: Writing architecture decision records

Six months into the Contoso migration, a new engineer looks at the network diagram and asks, "Why is all outbound traffic forced through one firewall? It looks like a bottleneck." Nobody in the room was there when it was decided. Someone says "best practice", someone else suspects it was the security team's idea, and the team spends an hour rediscovering reasons that were once clear. An **architecture decision record (ADR)** prevents this: a short document that captures one important decision, the reasons for it and the alternatives that were rejected. By the end of this lesson you should be able to write an ADR that a stranger could read in a year and understand why, and know which decisions deserve one.

### Which decisions need a record

You cannot write down every choice, and you should not. Write an ADR for decisions that are expensive to reverse or that many people will question: which region, one region or two, hub-and-spoke or flat network, Kubernetes or App Service, which database, how identities are managed. Skip trivial choices such as the name of a resource group. The test is: if someone changed this later without knowing why it was made, could they cause real harm? A second test is whether a newcomer would plausibly ask "why?" about it. Network design, identity design, the choice between a single region and two, and how data is backed up all pass both tests, so those get a record.

### The parts of an ADR

A widely used format, popularised by Michael Nygard, has five parts. The **title** names the decision. The **status** says where it stands: proposed, accepted, or superseded. The **context** describes the situation and the requirements pushing on the decision. The **decision** states what was chosen, in a sentence or two. The **consequences** list what becomes easier, what becomes harder and what new risks appear. The record is short on purpose, because a long one is not read. Each part has a job. The context stops the decision being read without its pressures, such as the budget or the team size. The decision is deliberately brief so nobody has to hunt for it. The consequences are the honest part: every choice makes something harder, and writing that down turns surprises later into things you expected.

### Always record the options considered

A decision with no alternatives is hardly a decision. Listing the options you weighed, and why each lost, shows the reader that the choice was real, and it saves you from reopening the same debate. Give each option an honest advantage as well as a disadvantage, because a straw man tells the reader nothing. In the example below, the flat network is simple but gives no central inspection; Virtual WAN is capable but more than a single region and one office needs.

### Tie every decision to a requirement

"It is best practice" is not a reason. "We chose a zone-redundant database because the recovery time is one hour and the data loss limit is fifteen minutes" is a reason, because it links to lesson 1. When requirements change, the links tell you which decisions to revisit. This is why the requirements document comes first and why each requirement gets a number you can refer to, such as R3. If a reviewer asks why you chose the more expensive firewall, you can point to requirement R3 and the figure behind it, and the discussion becomes whether R3 is right, which is the correct conversation to have. A decision you cannot tie to any requirement is either unnecessary or points to a requirement you never wrote down, and both are worth finding.

### Records are history, not drafts

Once an ADR is accepted, do not edit it to match what you later decided. Write a new ADR and mark the old one "superseded by ADR-012". The reasoning trail then shows how the thinking evolved, and the original context stays readable even after it stops being true. Keep ADRs in the same Git repository as the infrastructure code (modules 51 and 55), as plain text, numbered in order, and review them through pull requests, so the discussion happens before the decision is accepted instead of after.

### Use a framework as a checklist

To avoid forgetting an area, use the pillars of a well-architected framework as a prompt. The Azure Well-Architected Framework has five: reliability, security, cost optimization, operational excellence and performance efficiency. AWS has the same with sustainability as a sixth (module 69). Do not treat the framework as a score to maximise, since the pillars pull against each other: more redundancy improves reliability and raises cost. The ADRs are where you record which way you leaned and why. For a capstone you might write six to ten ADRs, one for each of these areas: landing zone and subscriptions, identity and access, network, compute platform, data and backup, disaster recovery, monitoring, and cost control. Each should be a page, not an essay.

### In practice
- A sample ADR. Notice that it names its alternatives, gives a reason for the choice, states the cost of the choice and links to requirements:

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
- Risk: firewall outage affects all spokes. Mitigation: deploy the firewall across availability zones where the region supports it.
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

### Key ideas

- An ADR records one significant decision, its reasons and its consequences, so people can understand it later.
- Write ADRs for decisions that are costly to reverse or often questioned, not for trivial choices.
- Use title, status, context, decision and consequences, plus the options considered and why each was rejected.
- Tie every decision to a numbered requirement.
- Never edit an accepted ADR. Supersede it with a new one, keep it in Git and review it with a pull request.

### Key terms
- **ADR**: a short record of one architecture decision, its reasons and its consequences.
- **Context**: the situation and requirements behind a decision.
- **Superseded**: replaced by a newer decision.
- **Trade-off**: giving up one benefit to gain another.

## Lesson 3: Diagramming the design

Contoso's security reviewer, finance director and a new network engineer each ask to see "the architecture". If you hand all three the same sprawling drawing, the reviewer cannot find the trust boundaries, the finance director cannot find the costly parts, and the engineer cannot find the address ranges. A diagram earns its place by answering a question for a specific reader. By the end of this lesson you should be able to choose which diagrams a design needs, say what each must show, label them so they can be reviewed, and keep them in a form that stays current.

### One diagram per audience and question

The common mistake is a single diagram of everything. Make several, each answering one question. The **C4 model** is a popular approach with four levels of detail: **context** (your system and the people and other systems around it), **containers** (the main applications and data stores inside it), **components** (the parts inside one container) and code. For a cloud design the first two levels plus a network view are usually enough. Start with the context diagram to show the boundaries, then zoom in only where a reader needs it.

### The diagrams this capstone needs

Four types cover most of what a reviewer asks. A **landing zone diagram** shows management groups, subscriptions and policies (module 58). A **network diagram** shows the hub, the spokes, address ranges, the firewall, the VPN or ExpressRoute, and DNS. A **request flow** shows what happens, step by step, when a customer places an order: which service receives it, what it calls and where the data ends up. A **recovery diagram** shows the primary and secondary regions, replication and the failover path, so people can see what happens in an outage. If you cannot draw the recovery path, you probably have not designed it.

### Show what matters

A good diagram makes the important things visible. **Trust boundaries** are the lines where the level of trust changes, such as where the public internet meets your network or where one team's responsibility ends. A **data flow** is the path and direction in which data moves, so arrows need a direction. Show **identity**: what authenticates to what and how. Show region and zone placement, because a design that looks resilient may sit in one zone. Include the pieces people forget, such as DNS and the route to the on-premises office. Decide before drawing which question each diagram answers, and put that question in its title: "How does an order reach the database?" is a better title than "Application architecture", because a reader can then judge whether the diagram answers it. If a diagram needs more than about fifteen boxes, it is probably answering two questions and should be split.

### Label with real names and numbers

A diagram of unlabelled boxes cannot be reviewed. Use real details: address ranges such as 10.10.0.0/16, SKUs, region names, and protocol and port on the arrows (HTTPS 443). Then a reviewer can check that ranges do not overlap, that the web tier is not reachable from places it should not be, and that the firewall rule exists. A good test is to pick one requirement, "inspect outbound traffic" for example, and trace it through the drawing with your finger. If you cannot, the diagram or the design is incomplete.

### Be consistent, and keep diagrams as code where you can

Use one shape for one kind of thing, add a legend, and use the official Azure or AWS icon sets so people recognise services. Do not mix styles. Where possible, draw with text-based tools such as Mermaid, whose diagrams are written as plain text, kept in Git, and reviewed like code, so a change to the design shows up as a change in the diff. Drawing tools such as draw.io (diagrams.net) and Microsoft Visio are common for network and landing zone drawings, and then you keep the source file next to the exported image.

### Date and version them

A diagram that is out of date is worse than none, because people trust it. Put a date and version on every diagram, keep it next to the ADRs, and update it in the same pull request as the change it describes. When a diagram shows how things were meant to be, label it as the target design, and when it shows what is deployed today, say so. Ideally the diagram is generated or checked from the deployed state, for example by exporting a network topology from the cloud portal and comparing it with the design, so drift between the picture and the real system gets noticed in a review instead of during an outage.

### In practice
- A Mermaid sketch of a hub-and-spoke network. It is plain text: each `subgraph` is a virtual network with its address range, and each arrow is a flow a reviewer can question. This is Mermaid source for a tool that renders it, so it is shown here as text:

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

### Key ideas

- Draw several diagrams, each for one audience and one question, instead of one drawing of everything. The C4 model's context and container levels, plus a network view, are usually enough.
- A capstone needs a landing zone diagram, a network diagram, a request flow and a recovery diagram.
- Show trust boundaries, data flows with direction, identity, and region and zone placement.
- Label with real names, ranges, SKUs, protocols and ports so the design can be reviewed, and trace a requirement through it to test completeness.
- Keep diagrams consistent, text-based where possible, dated, versioned and stored with the ADRs.

### Key terms
- **C4 model**: a way to draw software at four levels of detail.
- **Trust boundary**: a line where the level of trust changes.
- **Data flow**: the path and direction in which data moves.
- **Landing zone diagram**: a picture of management groups, subscriptions and policies.

## Lesson 4: Cost and risk estimates

Contoso's finance director looks at your diagram and says, "It is good. How much, and what could go wrong?" A design with no cost estimate is a sketch, and a design with no risks listed is a sales pitch. Leaders approve an architecture partly on its price and on how well you understand its dangers. By the end of this lesson you should be able to build a bottom-up cost estimate as a range with its assumptions, show where the hidden costs are, compare disaster recovery options by price against the targets they meet, and keep a risk register with owners.

### Estimate cost from the bottom up

Use the official calculators, the **Azure Pricing Calculator** and the **AWS Pricing Calculator**. Add the design one resource at a time: compute, storage, databases, networking, the firewall, monitoring, backup and the support plan. Save the estimate and share the link, because a number nobody can inspect will not be trusted. Prices change by region and over time, so note the date and the region next to the figure. A cost estimate with no date is already out of date. If the calculator offers a way to save a named scenario, keep one for each option you are comparing, so the numbers behind a recommendation can be reopened in a meeting.

### Look for the hidden costs

The bill is rarely just the virtual machines. **Egress**, data leaving the provider's network, is charged and surprises people whose applications serve large files. Logs sent to Log Analytics or CloudWatch are billed by volume and can become one of the largest lines. Backups and replication to a second region cost storage and transfer. Firewalls and gateways carry fixed monthly charges even when idle. Support plans, licences and, above all, the people to run the system all cost money (module 65). If a line is missing from the estimate, ask whether the service is free or you forgot it.

### Give a range, not a single number

One precise figure, such as 9,153 euros, implies certainty you do not have. Give a low, expected and high figure and name what drives each: "the high case assumes a sales event every month". This also protects you. If the actual bill is within the range, the estimate was good, and if it falls outside, you can see which assumption was wrong. If a director asks for one number to put in the budget, give the expected figure and say the range beside it, then let them decide how much headroom to hold. The range also shows how sensitive the cost is to the load assumption, and that tells you which assumption to check first.

### Compare options with prices

A cost estimate is most useful when it compares choices. Pay-as-you-go versus **reservations** or savings plans (module 66) is one comparison. Another is the cost of the disaster recovery choice, which should be explicit. **Backup and restore** is cheapest and slowest. **Pilot light** keeps a minimal copy of the core running in a second region, and **warm standby** keeps a scaled-down copy that can take over quickly. **Active-active** runs both regions at once, costs the most and recovers fastest. Tie each option to the RTO and RPO it can actually meet (module 46), so the decision is "which recovery target is worth how much", not a technology preference. Also compare the first year with the third, since reservations and migration costs change the picture.

### Assess risk with a register

A **risk register** is a table of things that could go wrong. For each, record how likely it is and how serious, what you will do about it and who owns it. Score likelihood and impact from 1 to 5 and multiply them to rank. The response is one of four: mitigate it, accept it, transfer it (for example with insurance or a provider's guarantee) or avoid it by changing the design. Include every kind of risk: technical (a single firewall, a quota limit), security (a leaked key), operational (six people cannot cover 24 hours), financial (a runaway bill from a test) and delivery (the migration finishing after the lease ends).

### Residual risk needs an owner

After you apply a mitigation, some risk remains. That is the **residual risk**. Ask an owner with authority to accept it in writing. A risk nobody has accepted is unfinished work, and when it happens the question "who knew?" gets uncomfortable. Finally, set budgets and alerts on the subscriptions so the first month's actual spend is compared with your estimate, and use any difference to correct the model. After each month, compare the actual spend line by line with the estimate, find the biggest gaps, and ask whether the cause was an assumption, a missing item or an unplanned change. A short note about what you learned improves the next estimate and shows leaders that the number was a working tool, not a guess to be defended.

### In practice
- An extract of a cost estimate, shown as a range with notes on what each line depends on. The figures are made up for practice, so in a real estimate every line comes from the calculator:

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

- A risk register extract. The score is likelihood multiplied by impact, so R4 ranks highest and should be handled first:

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

### Key ideas

- Estimate cost bottom-up with the Azure or AWS Pricing Calculator, recording the date and region, and save the estimate so others can inspect it.
- Include hidden costs: egress, log ingestion, backups and replication, fixed gateway and firewall charges, support, licences and people.
- Give a range with named drivers, and compare options such as reservations and disaster recovery levels against the RTO and RPO they meet.
- Keep a risk register with likelihood, impact, response and owner, covering technical, security, operational, financial and delivery risks.
- Get residual risk accepted by an owner, and compare real spend against the estimate after launch.

### Key terms
- **Pricing calculator**: the provider's tool for estimating the cost of a design.
- **Egress**: data leaving the cloud provider's network, often charged.
- **Risk register**: a table of risks, scores, responses and owners.
- **Residual risk**: the risk left after mitigations.

## Lesson 5: Presenting and defending trade-offs

You have the requirements, the decisions, the diagrams, the cost and the risks. Now you stand in front of Contoso's directors, a security lead and two engineers, and one of them says, "Why not just run everything in one region and save the money?" How you answer is part of the design. Every architecture is a set of trade-offs, and your job is to show that you chose them knowingly. By the end of this lesson you should be able to structure a short presentation for a mixed audience, lead with your recommendation, be honest about weaknesses, back claims with evidence and answer hard questions without becoming defensive.

### Know who is in the room

Different people need different things from the same design. Executives want the business outcome, the cost, the risk and the timeline. Security and operations want the controls, who owns what and what happens when something fails. Engineers want the detail. Prepare one short version that works for all of them, and keep the detail behind it, in backup slides or the ADRs, for those who ask. If you start with the detail, the executives stop listening, and if you stay high-level, the engineers stop trusting you.

### A structure that works

Open with the problem and the requirements, in two minutes. Show the proposed design in one diagram and its main decisions. Then show the key trade-offs: what you chose and what you gave up. Then cost and risk, then the plan and next steps, and then take questions. The same order as the document you built, so nothing is new to you and little is new to the reader. Keep it to a handful of slides and one diagram on screen at a time. If a slide needs more than a minute to explain, split it, or move the detail to a backup slide. Practise the timing so that questions get the time they deserve, because the questions are where your audience decides whether to trust the design.

### Lead with the decision

Do not make the audience wait for the answer. Give the recommendation first and the reason second: "We recommend a warm standby in North Europe. It meets the one-hour recovery target for about 700 euros a month, where active-active would cost about three times that." The listener now knows what you propose, what it costs and what you rejected, in two sentences. Then you can walk through the reasoning for anyone who wants it. This habit also protects the meeting from drifting: if the first thing said is the recommendation, the discussion is about whether to agree with it, instead of everyone guessing where you are heading while you present background.

### Be honest about trade-offs

A design that claims no weaknesses loses trust, because everyone in the room knows it has some. Say what the design does not do: "This design survives a zone or a region failure, but it does not protect against a bad deployment. That is covered by our change process and backups." Naming the limit shows that you understand the system and invites help with the remaining risk, rather than leaving someone else to discover it later. Do this for the main limits, not for every small gap: the single points of failure that remain, the risks you accepted, and the things the design does not try to do. Listeners usually respond well to a candid limit paired with a plan, and badly to one they find themselves.

### Back claims with evidence

A claim is stronger when it points at something. Link statements to the requirement, the ADR, the calculator estimate or a test result. "We ran a failover game day and it took 38 minutes" (module 70) is evidence. "It should work" is not. If you have no evidence, say what test you will run and when. Evidence also includes the working you did: a screenshot of the calculator estimate, the load figure the sales director confirmed, the policy compliance report. Bring the two or three that matter most and keep the rest ready, so you can answer "how do you know?" in a sentence.

### Handle questions well

Listen to the whole question before you answer, restate it so the questioner knows you understood, and answer that question briefly. If you do not know, say so and promise a time when you will find out, because a bluff discovered later costs far more than an admitted gap. Invite objections before the final meeting, in a review with a few of the people who will be there, so you meet the hard question the first time in private. When someone challenges a choice, a useful reply is "What would need to be true for you to choose differently?" Often it exposes a requirement you missed, and that is information, not defeat.

### Finish with decisions and next steps

End by stating what is decided, what is still open and what you need from the audience: a budget, an approval, a named owner or a date. Close with the next 30, 60 and 90 days, so the design turns into work: the first landing zone, the pilot migration, the first game day. A presentation that ends without a decision, an owner and a date has not finished its job. Afterwards, record the outcome, whether approved, approved with changes or deferred, send the notes to everyone who attended, and update the status of the ADRs. A decision that is made in a room and never written down will be remade, differently, a month later.

### In practice
- A one-page summary slide structure. Each line matches a part of the talk above, so the slides follow the same order as your reasoning:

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

### Key ideas

- Know your audience: executives want outcome, cost, risk and timeline, security and operations want controls and failure handling, and engineers want detail.
- Use a clear structure: requirements, design, key trade-offs, cost and risk, plan, then questions.
- Lead with the recommendation and the reason, and be honest about what the design does not cover.
- Back every claim with evidence such as requirements, ADRs, estimates and test results, and do not bluff when you do not know.
- Invite objections early, and end with decisions needed, owners, dates and the next 30, 60 and 90 days.

### Key terms
- **Trade-off**: a deliberate choice that gains one thing and gives up another.
- **Stakeholder**: a person with an interest in or authority over the outcome.
- **Evidence**: tests, numbers and records that support a claim.
- **Next steps**: the concrete actions, owners and dates that follow a decision.

