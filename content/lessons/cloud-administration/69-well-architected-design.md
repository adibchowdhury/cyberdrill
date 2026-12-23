# Module 69: Designing Reliable and Well-Architected Solutions

Anyone can put a few resources in a cloud account and call it a solution. A well-architected solution keeps working when something fails, performs under load, stays secure, costs what it should and can be run by a small team. This module introduces the Azure and AWS Well-Architected frameworks, then looks at each of their pillars and ends with how to review an existing design.

## Lesson 1: The Azure and AWS Well-Architected frameworks

Marcus Webb, the IT manager at an example company called Tailwind Books, has been handed a design for a new online shop by an outside contractor. It runs, the demo worked, and the invoice is due. His question is the one this whole module answers: "Is it any good?" He cannot answer by asking whether it works, because almost everything works on a quiet afternoon. A **well-architected framework** is a set of design principles and questions from a cloud provider that helps you judge whether a workload is built well. It is guidance, not a certification of the workload. After this lesson you will be able to name the pillars of the Azure and AWS frameworks, explain what a workload is and why requirements come first, and describe how the review tools fit in.

### Why "it works" is not enough

Think about what the contractor's demo did not show. What happens when the one database server restarts at 09:00 on Black Friday? What happens when someone finds the database's public address? What does the design cost per month once real traffic arrives, and can two people who did not build it keep it running? A system can pass the demo and fail every one of these questions. The frameworks exist because the same handful of questions turn up in every design, and experienced architects learned them the hard way. They give you the questions in an order, so you do not have to remember them or rely on one expert's judgment.

### The pillars

Both providers organize their guidance into **pillars**, each an area of design quality. The Azure Well-Architected Framework has five: **Reliability** (keeping working and recovering from failure), **Security** (protecting data and systems), **Cost Optimization** (spending on what delivers value), **Operational Excellence** (building, deploying and running the workload well) and **Performance Efficiency** (meeting demand with the right resources).

The AWS Well-Architected Framework has the same five ideas plus a sixth, **Sustainability**, which asks how to reduce the environmental impact of running the workload. AWS lists them as Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization and Sustainability. The two frameworks overlap heavily, so what you learn for one carries over to the other. In this module the pillars appear in lessons 2 to 4, and lesson 5 combines them in a review.

### What a workload is, and why you review one

A **workload** is a collection of resources that together deliver one business capability. Tailwind's online shop, with its web servers, application servers and database, is a workload. The company's whole subscription is not, because it holds many unrelated things, and a review of "everything" produces findings nobody owns. Always say which workload you are reviewing and where its boundary is. The boundary includes the things the workload depends on, such as the identity service its users sign in with and the network it runs in, because a weakness there is a weakness of the workload, even when another team owns it. Writing the boundary down also stops the review from drifting into other systems halfway through.

### Requirements come first

A design is good or bad only against requirements. A single-server design is excellent for an internal page used by five people during office hours and reckless for a shop that earns most of its income in one week. Before judging anything, write down the requirements: how much downtime is acceptable, how fast it must respond, which data is sensitive, what the budget is and who will run it. Without them there is nothing to judge the design against and every design looks fine. Marcus's first step is therefore to ask the business for numbers, not to open the diagram.

### Trade-offs between pillars

The pillars pull against each other, and good design means choosing deliberately. Extra copies of a server raise reliability and cost. Strong security controls such as private networking and approval steps can add friction and operations work. A cheaper design may fail the availability target. The frameworks call these **trade-offs**, and a good review states them honestly: "this costs more, and here is the requirement that justifies it." A trade-off is not a flaw to be removed. It is a choice to be made on purpose, by the person who owns the workload, with the consequences understood. The worst case is a trade-off made by accident, such as a team that saved money by skipping the second database server without anyone deciding that a long outage was acceptable.

### The tools

Both providers give you tools to run a review. Microsoft publishes the Azure Well-Architected Review, an assessment on Microsoft Learn, and **Azure Advisor**, a service that looks at your actual resources and produces recommendations. AWS provides the **AWS Well-Architected Tool** in the console, where you define a workload, answer questions for each pillar and record the risks and improvement plans. Use the frameworks before launch, again at regular intervals, and before major changes. A design that was well-architected a year ago may not be today, because the workload and the provider's services have both changed.

### In practice

- Ask the same opening questions of any design: what does it do, who uses it, what happens if it fails, what data does it hold, and how much does it cost per month? Marcus writes the answers for the Tailwind shop on one page.
- Write the workload's requirements in one page before reviewing: availability target, recovery time, data sensitivity, expected load and budget.
- Use Azure Advisor for quick, concrete findings. `--category` filters the recommendations; in the command line, `HighAvailability` is the category the portal calls Reliability:

```bash
az advisor recommendation list --category HighAvailability -o table
az advisor recommendation list --category Security -o table
```

The output has one row per recommendation, with the affected resource, its impact and a short description. Treat the rows as evidence for your review, not as the review itself.

### Common mistakes

- Treating the framework as a checklist to tick, not as questions to think about.
- Reviewing without written requirements, so everything seems fine.
- Chasing every recommendation. Some cost more than the risk they remove.
- Reviewing once and never again.
- Believing a design that works on day one is well-architected.

### Key ideas

- A well-architected framework is guidance for judging a workload, not a certificate.
- Azure has five pillars (Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency). AWS has the same five plus Sustainability.
- A workload is one set of resources delivering one business capability, and you review a workload, not a whole account.
- A design is judged against written requirements, and the pillars involve trade-offs.
- Azure Advisor, the Azure Well-Architected Review and the AWS Well-Architected Tool support reviews, which are repeated.

### Key terms

- **Pillar**: one area of design quality, such as reliability or security.
- **Workload**: the set of resources that delivers one business capability.
- **Trade-off**: a case where improving one quality weakens another.
- **Design principle**: a general rule that guides good decisions in a pillar.

## Lesson 2: Reliability and performance

Marcus asks the contractor what happens if the database server fails. The answer is "you restore it from last night's backup", which would take hours and lose a day of orders. Whether that is acceptable depends on what the shop needs, and putting numbers on it is what reliability design starts with. **Reliability** is the ability of a workload to do its job and to recover from failure. **Performance efficiency** is the ability to meet demand with the right resources. After this lesson you will be able to turn an availability target into allowed downtime, explain recovery objectives, and say how to remove single points of failure and scale a workload.

### Availability as a number

**Availability** is the share of time a service works, usually written as a percentage. The percentages sound close but the downtime they allow is very different. A year has about 8,760 hours. A target of 99.9% allows around 8.8 hours of downtime a year. A target of 99.99% allows around 53 minutes. Each extra "nine" cuts the allowed downtime to a tenth, and each one usually costs noticeably more to achieve, because it means more redundancy and more automation.

That is why the target is a business decision. For Tailwind's shop, an outage costs lost orders and a damaged reputation, but a few hours of downtime a year may be tolerable, so 99.9% could be the sensible aim, and 99.99% a costly luxury. Agree the number with the business before designing.

### What a provider's SLA means for your design

A **service level agreement (SLA)** is the provider's promise of availability for one service, with a credit if they miss it. It is not a promise about your whole solution. When parts depend on each other in a chain, their failure chances combine, so the availability of the whole is lower than that of any single part. If the web tier, the application tier and the database each have 99.9% availability and all three are needed, the combined figure is roughly 0.999 × 0.999 × 0.999, about 99.7%. Redundant parts in parallel work the other way: two independent copies, either of which can serve, fail together far less often than one copy does. This is why a design with one database instance cannot honestly claim the SLA of a larger design.

### Removing single points of failure

A **single point of failure** is any one component whose failure takes the whole workload down. The fix is redundancy: run more than one instance behind a load balancer, so a failed instance is replaced in the pool while users continue. Provider datacenters can fail as a whole, so spread instances across **availability zones**, which are physically separate datacenter locations within a region, each with independent power, cooling and networking. Putting every instance in one zone and calling it highly available is a classic mistake. Use more than one region only when your requirements justify the extra cost and complexity, for example a strict recovery target.

### Recovery objectives

Two numbers describe what recovery must achieve. The **recovery time objective (RTO)** is how long the workload may be down. The **recovery point objective (RPO)** is how much data you may lose, measured in time: an RPO of one hour means that after recovery you may lose up to the last hour of changes. These set the design. A long RTO and RPO can be met by backups and a manual restore. A short RTO needs a standby already running. Very short ones need the workload running in two places at once, which is **active-active**. The shop's one-day RPO from the contractor's nightly backup is the first thing Marcus questions.

### Designing for failure

Assume components will fail and make the system handle it. Use health probes so the load balancer stops sending users to a broken instance, and automatic restarts so it comes back. Add retries with back-off (waiting a little longer between tries) for temporary errors, and timeouts so a slow dependency does not hold every request and bring the whole workload down. Then test failure on purpose by shutting down an instance in a test environment and watching what happens, because a recovery plan that has never been run is an assumption.

### Performance: matching resources to demand

Performance efficiency is about getting the right amount of capacity without waste. Choose the right size and service for the job. Use caching and a content delivery network, which keeps copies of static content near users, so repeated reads do not hit the database. Put data close to the users who need it. Measure a baseline of normal performance, then load test before launch, because guesses about capacity are often wrong.

To handle more demand you can **scale up**, which means a bigger instance, or **scale out**, which means more instances. Scaling up is simple but has a ceiling and usually needs a restart. Scaling out has no such ceiling but needs a design where instances do not hold unique local state, such as files saved on one server's disk, so any instance can serve any request. Autoscaling adds and removes instances for you based on a metric such as CPU.

### In practice

- Spread virtual machines across zones when creating a scale set. `--zones 1 2 3` places instances across three zones and `--instance-count 3` starts three:

```bash
az vmss create --resource-group rg-app --name vmss-web \
  --image Ubuntu2204 --instance-count 3 --zones 1 2 3 \
  --vm-sku Standard_D2s_v5 --admin-username azureuser --generate-ssh-keys
```

- Add an autoscale rule on CPU. The first command creates the autoscale settings with a minimum, maximum and default count. The second adds a rule: when average CPU over 10 minutes exceeds 70 percent, add one instance:

```bash
az monitor autoscale create --resource-group rg-app --resource vmss-web \
  --resource-type Microsoft.Compute/virtualMachineScaleSets \
  --name autoscale-web --min-count 3 --max-count 9 --count 3
az monitor autoscale rule create --resource-group rg-app --autoscale-name autoscale-web \
  --condition "Percentage CPU > 70 avg 10m" --scale out 1
```

A complete setup also needs a scale-in rule, for example CPU below 30 percent, or instances are added and never removed.

- Compute the downtime each target allows: 365 days × 24 hours × (1 − target). For 99.9% that is 8,760 × 0.001 = 8.76 hours. Use the result to talk about cost with the business.
- Test a restore from backup. A backup that has never been restored is an assumption.

### Common mistakes

- Putting every instance in one zone and calling it highly available.
- Quoting a high SLA for a design with a single database instance.
- Setting RTO and RPO without ever testing recovery.
- Scaling up a VM to fix a design that needs scaling out.
- Skipping load tests, then finding limits in production.

### Key ideas

- Availability is a percentage, and each extra nine cuts the allowed downtime to a tenth and raises the cost. Agree the target with the business.
- Components in a chain have a lower combined availability than any one of them. Redundant parts in parallel raise it.
- Remove single points of failure with several instances, zones, and regions only when justified.
- RTO is how long you can be down and RPO is how much data you can lose, and they decide the recovery design.
- Design for failure with probes, retries, timeouts and tests, and scale out with stateless instances and autoscaling.

### Key terms

- **Availability**: the share of time a service works.
- **SLA**: a provider's availability commitment for a service.
- **RTO / RPO**: the maximum acceptable downtime and data loss.
- **Availability zone**: an isolated datacenter location inside a region.
- **Single point of failure**: one component whose failure stops the whole workload.

## Lesson 3: Security and cost pillars

The contractor's design gives Marcus a second worry. The database server has a public IP address so that the contractor could reach it from home, and nobody removed it. It also uses the same size of server as the production web tier, and it runs all night in the test environment. One finding is a security hole and the other is wasted money. Security and cost often pull in opposite directions, and both must be designed in from the start, not added at the end. After this lesson you will be able to apply the main security principles to a design, think about cost in a way that ties it to requirements, and weigh the two against each other.

### Security principles

Both frameworks return to a few ideas. **Least privilege** means that every person, program and device gets only the access it needs, so a stolen credential does limited damage. **Defense in depth** means using several layers of protection, such as network rules, authentication, encryption and monitoring, so one failure is not fatal. **Zero trust** means verifying every request explicitly, whatever network it comes from, and assuming that a breach may already exist. Data should be **encrypted at rest** (while stored) and **in transit** (while moving). Identities are now the main perimeter, because attackers more often log in than break in, so protect and monitor them most carefully.

### Putting the principles into practice

Each principle becomes a concrete design choice. Use **managed identities** instead of stored passwords, so applications get access without a secret in a file. Keep the secrets that remain in Key Vault or AWS Secrets Manager. Close management ports such as SSH and RDP to the internet. Use **private endpoints**, which give a data service such as a database a private address inside your network, instead of a public one. Separate tiers with network security groups. Require multifactor authentication for administrators, turn logging and alerting on, and use policy to enforce these rules, so that the next person who builds something cannot undo them by accident.

Remember the **shared responsibility model**: the provider secures the platform, but the configuration of your workload is yours. A public database address is not the provider's mistake.

### Classifying data

How much security a design needs depends on what it holds. A workload that stores payment or health data needs stronger controls than one that serves public brochures, and the law may require specific ones. So classify the data first. Tailwind's shop holds customer names, addresses and order histories, which makes the database the most valuable and most exposed part of the design, and is why a public address on it is the finding Marcus will rank highest. Classification also tells you where to spend: the product images, which are public anyway, need far less protection than the order records, and treating both the same wastes effort on one and may under-protect the other.

### Thinking about cost

**Cost optimization** is not about spending as little as possible. It is about spending on what delivers value and not on what does not. The usual principles are these. Choose the right size and service for each job, because a larger server than needed is paid for every hour. Scale to demand, so capacity falls when traffic does. Turn off what is not needed, such as test environments at night. Use commitments such as reservations for steady loads that will run for a long time, which are cheaper than paying by the hour. And measure cost against something the business understands, such as cost per order, so you notice when it rises faster than revenue.

Cost estimates are often wrong because they miss lines: data leaving the provider's network, called **egress**, which is usually billed, plus monitoring, backups and licences. List the costs line by line and note which requirement causes each one.

### Weighing security against cost

The two pillars trade off, and the right answer depends on the workload. A design with two regions, private networking and a premium database may be correct for a payments system and wasteful for an internal wiki. The review should say so, and tie each cost to a requirement: "the second region costs about as much as the first, and it is there because the business needs a one-hour recovery." Both pillars also depend on **visibility**: tags that show who owns what, budgets that warn before overspending, and logs and dashboards, which earlier modules covered. Without them you cannot see either the risk or the waste.

The AWS framework adds **sustainability** as a sixth pillar, and sustainability appears in Azure guidance as well. In practice it points the same way as good cost practice: right-sized, well-used resources consume less energy as well as less money.

### In practice

- Check the main security exposures of a workload. The first command lists network security groups. The second shows whether each storage account allows public blob access. The third lists the names of Defender for Cloud assessments that are failing, with `-o tsv` giving plain text:

```bash
az network nsg list --query "[].{name:name, rg:resourceGroup}" -o table
az storage account list --query "[].{name:name, publicAccess:allowBlobPublicAccess}" -o table
az security assessment list --query "[?status.code=='Unhealthy'].displayName" -o tsv
```

- List the costs of a design line by line (compute, storage, network egress, licences, monitoring) with the current provider calculator, and note which cost comes from which requirement.
- For each security gap, record likelihood, impact and the fix, and rank by risk.

### Common mistakes

- Adding security at the end, when it is expensive to change.
- Applying maximum controls everywhere, which makes the system hard to use and costly.
- Choosing the cheapest design that cannot meet the availability target.
- Forgetting data transfer (egress) and monitoring costs in the estimate.
- Treating security as the provider's job. Remember shared responsibility.

### Key ideas

- Security principles are least privilege, defense in depth, zero trust, encryption at rest and in transit, and protecting identities.
- Concrete choices follow: managed identities, a secret store, no public management ports, private endpoints, segmentation, MFA, logging and policy.
- Data classification decides how strong the controls must be.
- Cost optimization means spending on value: right size, scale to demand, turn off the unused, commit for steady load, and measure cost per business unit.
- Security and cost trade off, so tie every control and every cost to a requirement.

### Key terms

- **Defense in depth**: layered controls so one failure is not fatal.
- **Zero trust**: verify every request and assume a breach may already exist.
- **Least privilege**: giving only the access needed.
- **Private endpoint**: a private network address for a service, so it need not be reached over the internet.
- **Egress**: data leaving the provider's network, usually billed.

## Lesson 4: Operational excellence

Suppose Tailwind's shop is fixed and launched. Six months later the contractor has gone, and a small team has to run it. They discover that the servers were set up by hand, nobody wrote down how, the only monitoring is a CPU graph, and a bad update on a Friday afternoon takes an hour to undo because there is no tested way back. **Operational excellence** is about how a workload is built, deployed, monitored and improved, so a small team can run it safely. After this lesson you will be able to describe the practices that make a workload easy to operate and explain why each one matters.

### Automate, so environments are repeatable

The first practice is to define infrastructure as code. **Infrastructure as code** means writing the description of your resources in files (Bicep or ARM templates for Azure, CloudFormation for AWS, or Terraform for either) and deploying them through a pipeline instead of clicking in the portal. The benefits are practical. An environment can be rebuilt exactly, so a test environment really matches production. Changes are reviewed like any other code. And there is a record of what changed and who approved it. Manual portal changes cause **drift**, the gap between the real environment and its description, and drift is how a rebuilt environment ends up different from the original in ways nobody remembers.

### Change in small, reversible steps

Release often in small steps with a way back, instead of rarely in large, risky releases. The techniques from the previous module apply: deployment slots, blue-green releases and canary releases all let you move traffic gradually and reverse quickly. A small release is easier to understand, so when something breaks you know where to look. For the Friday-afternoon update in the story, a slot swap would have made the way back a single command. Small steps also make releases boring, which is the goal: when releasing is routine, teams do it on a Tuesday morning with people at their desks instead of saving up a month of changes for a risky weekend. Feature flags, which switch a new feature on for a few users first, extend the idea by separating deploying code from exposing it.

### Observe the workload

You cannot operate what you cannot see. **Observability** means being able to understand a system's state from its outputs: **metrics** (numbers over time, such as requests per second), **logs** (records of events) and **traces** (the path of one request through several services). Define what healthy looks like first, then alert on what users feel, such as error rates and response times, as well as on resource limits like CPU. An alert for "disk almost full" is useful, but an alert for "checkout failing" is what tells you the business is hurting. Every alert needs a named person or team who responds, or it only adds noise.

### Prepare for failure

Operational excellence assumes that incidents will happen. Keep runbooks for the known failures, rehearse incident response and recovery, and learn from each incident with a blameless review. The previous module covered these in detail; this pillar asks whether they exist for your workload. A design with no runbook for restoring the database is incomplete, however good its diagram. The practical test is to ask what the on-call person does at 03:00 when the shop's checkout stops working: where is the alert sent, which page tells them the first three things to check, who do they call if that fails, and have they ever practised it? If the honest answer to any part is "we would work it out", the workload is relying on the memory of whoever happens to be awake, and that is a risk to record in the review.

### Standardize and document

Decisions are expensive, and mistakes are cheap to make when everything is done differently. **Standardize** naming, tags, network layout, policies and common templates, so people do not invent a new convention for each project. Organizations often provide a prepared environment called a landing zone, with the networking, identity and policy already in place, so a new workload starts from a safe baseline. And **document** the architecture, its dependencies and the reasons for the key decisions. A design that only its author understands is a risk, because the author will eventually move on.

### People and process

Finally, operations is not only technical. A workload needs a clear owner, an on-call arrangement that shares the load fairly, and time to pay down technical debt, the shortcuts taken to ship earlier that must eventually be repaired. Teams that run only on goodwill and heroics eventually lose their best people. In a review, ask who gets paged when the shop breaks, whether that person has a backup, how often the same alert wakes them without needing action, and when the team last had time to fix something that was not an emergency. The answers show whether the workload can be run next year as well as this month.

### In practice

- Deploy a template with a what-if preview, so you see changes before they are applied. The first command only reports what would change. The second applies the template:

```bash
az deployment group what-if --resource-group rg-app --template-file main.bicep
az deployment group create --resource-group rg-app --template-file main.bicep
```

- Create an alert on a user-facing symptom, for example HTTP 5xx errors on a web app, and send it to a named action group.
- Keep the architecture diagram, the runbooks and the list of owners in version control with the code.
- Review every manual production change and either automate it or record why it is exceptional.

### Common mistakes

- Treating a manual setup as the documentation.
- Having monitoring but no alerts, or alerts nobody owns.
- Releasing without a rollback plan.
- Skipping runbooks because "the team knows".
- No owner for the workload, so issues wait.

### Key ideas

- Define infrastructure as code and deploy through a pipeline so environments are repeatable and drift is avoided.
- Release in small, reversible steps.
- Observe with metrics, logs and traces, and alert on what users feel, with a named responder for every alert.
- Prepare for failure with runbooks, practice and blameless reviews.
- Standardize, document, and give the workload an owner and a sustainable on-call arrangement.

### Key terms

- **Infrastructure as code**: describing infrastructure in files that are versioned and deployed automatically.
- **Drift**: differences between the real environment and its definition.
- **Blue-green deployment**: running old and new versions side by side and switching traffic.
- **Observability**: the ability to understand a system's state from its metrics, logs and traces.
- **Technical debt**: shortcuts taken now that will need repair later.

## Lesson 5: Reviewing an architecture

Now Marcus has the vocabulary and can answer the contractor's design with a written review. A review compares a design with the requirements and the pillars, then reports the gaps, the risks and the fixes in an order that helps the decision-makers. After this lesson you will be able to carry out a review of a simple three-tier design, record findings in a useful form and rank them.

### Start with the requirements and the picture

Begin where lesson 1 said to: with what the workload is for, who uses it, how critical it is, and its availability, recovery, security and budget needs. Then read the diagram by following one request from the user to the data and back, naming every component it passes. For Tailwind's shop a customer's browser reaches a web server, which calls an application server, which reads and writes a database. This design is called **three-tier**: a web tier that faces users, an application tier that holds the business logic and a data tier that stores information. Tracing the path shows you where the design depends on one thing and where it is exposed.

### Walk through the pillars

Take each pillar in turn and ask its questions of every tier. For reliability: is there a single point of failure, and what happens if an instance or a zone fails? For security: how are users and services authenticated, where is data encrypted, and what is reachable from the internet? For cost: what does it cost and what would reduce it? For operations: how is it deployed, monitored and recovered? For performance: what happens under double the load?

The three-tier shape has common findings. All three tiers sit in one subnet with no separation. There is a single database instance with no replica and no tested backup. Application or database servers have public IP addresses. Secrets sit in configuration files. There is no autoscaling, little monitoring and a manual deployment. The contractor's design for Tailwind has most of them, and each is a finding.

### Recording a finding

A finding is useful only if the reader can act on it. For each one, record the **pillar**, the **risk** (what could go wrong and how badly), the **evidence** (where you saw it, such as a resource name or a diagram label), the **fix** and the **effort**. "Improve security" is not a finding. "The database VM has a public IP and port 1433 open to the internet; remove the public IP and use a private endpoint or private subnet" is. Be specific, and be fair: also say what the design does well, because the owner should keep those parts and because a review with only criticism is less likely to be believed.

### Reviewing the Tailwind design

Here is how the walk-through plays out for the contractor's design. Tracing the request, Marcus finds one web server, one application server and one database server, each a single virtual machine in one zone. The reliability findings follow at once: lose any one machine and the shop stops, and the nightly backup means a failed database loses up to a day of orders, far beyond the one-hour recovery point the business asked for. The security walk-through finds the database's public address and a password stored in a configuration file on the application server. The cost walk-through finds identical large servers running all night in the test environment. The operations walk-through finds that the servers were configured by hand, so nobody can rebuild them, and that the only alert is high CPU on the web server.

Notice that each finding came from asking a pillar's question of a specific component, not from a general feeling that the design was weak. Notice too that some things are done well: the shop uses encrypted connections everywhere, and the application tier cannot be reached from the internet. The review records both, and the strengths go in the report.

### Ranking and reporting

Thirty unranked findings overwhelm the reader. Rank by **risk and effort**: do the high-impact, easy fixes first, then the high-impact ones that need more work, and leave the low-impact, costly ones for last. Some fixes need a decision about budget or about how much risk to accept, and the review should say so plainly instead of hiding them in a list.

A review is advice. The workload owner decides which risks to accept, and the decision, with the name of the person who made it, should be recorded as an **accepted risk** with a date to look at it again. Do not change the design yourself during the review: if you quietly fix things, the owner never learns the risk existed, and never decides.

### In practice

- Use a simple table in your report:

| Pillar | Finding | Risk | Fix | Priority |
| --- | --- | --- | --- | --- |
| Reliability | One database VM, no replica | High | Use a managed database with zone redundancy and test restore | 1 |
| Security | Database has a public IP | High | Remove it and use a private endpoint | 1 |
| Cost | VMs run 24/7 in test | Medium | Auto-shutdown outside office hours | 3 |

- Structure the written review as: summary and verdict, requirements assumed, strengths, findings by priority, a short plan, and open questions.
- Record any assumptions you made, such as "assumed 99.9% availability target", so the owner can correct them.
- Re-review after the changes to confirm the risks are closed.

### Common mistakes

- Reviewing against your own preferences instead of the stated requirements.
- Listing thirty findings with no priority.
- Writing vague advice with no fix.
- Criticizing without mentioning strengths.
- Changing the design during the review instead of reporting, so the owner never decides.

### Key ideas

- Start with requirements and trace one request through the diagram.
- Walk each pillar's questions through every tier of the three-tier design, and watch for the usual findings.
- Record each finding with pillar, risk, evidence, fix and effort, specific enough to act on.
- Rank by risk and effort, mention strengths, and leave decisions on accepted risk to the owner.

### Key terms

- **Three-tier architecture**: a design with web, application and data layers.
- **Finding**: a gap between the design and good practice, with its risk.
- **Risk acceptance**: a recorded decision to leave a known risk unfixed.
- **Remediation plan**: the ordered list of fixes with owners.

## Lesson 6: Running a Well-Architected Review and building a backlog

Lesson 5 showed how to review a design on your own. In a real team you rarely review alone, and the report alone changes nothing. A Well-Architected Review is a structured session where the people who built the workload answer the framework's questions, and the output is a ranked list of work. This lesson covers the tools that guide that session and how to turn the answers into a backlog the team will actually do. After it you will be able to prepare, run and follow up a review.

### A conversation, not an audit

A review is a conversation with the workload team, not an audit done to them. If the reviewer reads the diagram alone and hands down a verdict, the team becomes defensive and the answers the reviewer needs go unspoken. Put the right people in the room: the architect, an operations lead, a security contact and the product owner. Each pillar has questions only one of them can answer. The architect knows why the database is a single instance, operations knows how the last restore went, and the product owner knows what an hour of downtime costs the business. Agree a simple rule at the start: when nobody knows an answer, write "unknown" and move on, because an honest gap is a finding in itself and a guessed answer hides it.

### The guided tools

Both clouds provide a tool that asks the questions for you. Microsoft publishes an Azure Well-Architected Review assessment on Microsoft Learn that asks questions per pillar and produces recommendations. AWS offers the **AWS Well-Architected Tool** in the console: you define a workload, answer the questions for each pillar and get an improvement plan. It counts the problems it finds as **high risk issues** and **medium risk issues**, and lets you set an improvement status for each, including "Risk Acknowledged" when the owner chooses to accept it. You can also save a **milestone**, a snapshot of your answers at a point in time, so that after the fixes you can show how the picture has changed.

Azure also has **Azure Advisor**, which analyzes your actual resources and gives automated recommendations in five categories: reliability, security, cost, operational excellence and performance. Treat Advisor as evidence for the review, not a replacement for the conversation, because it can see your configuration but not your business requirements. A recommendation to add a replica is wrong for a test database that is rebuilt every night.

### Scope before you start

Decide what you are reviewing before the session. Pick **one workload** with a clear boundary, such as the customer web shop and its database, agree its availability, recovery and cost targets, and note what is out of scope. Put the boundary and the targets in writing and have the product owner confirm them, because a target nobody agreed to is the first thing people dispute when a finding turns out to be inconvenient. A vague scope such as "the whole platform" produces a long list of findings that nobody owns. Share a one-page summary and the architecture diagram beforehand, so the meeting is spent on questions instead of explanations.

### From findings to a backlog

The result of the review is a **backlog**: an ordered list of work items. Each finding becomes an item with an owner, a pillar, a risk rating and a rough effort, in the ticket system the team already uses. A report that nobody turns into tickets changes nothing, and it is usually the last step that gets skipped. Sort by risk first and then by effort, so quick, high-impact fixes sit at the top where they are done soon.

Some findings will not be fixed, for good reasons such as cost or low likelihood. Record these as **accepted risks**: write down who accepted them, why, and when to look at them again. A recorded decision is a very different thing from a risk nobody noticed.

### Repeating the review

One review is a snapshot. Run one at design time, again before launch, and then on a schedule or after any major change, because workloads grow, staff change and the provider adds and retires services. Compare each review with the last, using milestones or saved reports, to see whether the risks are really closing. Do not review everything in one sitting: a pillar or two per session, an hour or two each, keeps people concentrating and keeps the answers honest. Finally, treat the tool's scores with care. A perfect score against the wrong requirements is still the wrong design.

### In practice

- Prepare a one-page workload summary: what it does, who uses it, the targets, and an architecture diagram.
- During the session, record each answer with its **evidence** (a screenshot, a resource ID, a policy name) so the findings can be checked later.
- Pull Advisor recommendations for the scope and compare them with the review answers. `--resource-group` limits the output to the workload's resource group:

```bash
az advisor recommendation list --resource-group rg-webshop --output table
```

- If you use AWS, list your workloads and the milestones you saved with the Well-Architected Tool's command line:

```bash
aws wellarchitected list-workloads
aws wellarchitected list-milestones --workload-id <workload-id>
```

- Turn the findings into tickets. A useful ticket reads: "Add a zone-redundant replica for the orders database. Pillar: Reliability. Risk: high. Effort: 3 days. Owner: data team."
- Agree which risks are **accepted** instead of fixed, write down who accepted them and when to look again, and schedule the follow-up review.

### Common mistakes

- Running the session with only architects, so operations and security questions get guessed.
- Reviewing a vague scope such as "the whole platform", which produces findings nobody owns.
- Treating tool scores as the goal. A perfect score on the wrong requirements is still the wrong design.
- Producing a document and no backlog items.
- Never repeating the review, so the findings go stale as the workload changes.

### Key ideas

- A review is a conversation with the whole workload team, with a clear scope and a prepared summary.
- The Azure Well-Architected Review, Azure Advisor and the AWS Well-Architected Tool guide the questions. Advisor and the tool give evidence and tracking, not judgment.
- The output is a backlog of owned, rated tickets, with accepted risks recorded.
- Reviews repeat, and milestones show progress.

### Key terms

- **Well-Architected Review**: a structured session that assesses a workload against the framework's pillars.
- **Milestone**: a saved snapshot of review answers in the AWS Well-Architected Tool, used to show progress.
- **Azure Advisor**: an Azure service that gives automated best-practice recommendations for your resources.
- **Backlog**: the ordered list of work items that come out of the review.
- **Accepted risk**: a known finding the owner chooses not to fix, recorded with a reason and a review date.
