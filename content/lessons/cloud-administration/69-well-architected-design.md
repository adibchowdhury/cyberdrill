# Module 69: Designing Reliable and Well-Architected Solutions

Anyone can put a few resources in a cloud account and call it a solution. A well-architected solution keeps working when something fails, performs under load, stays secure, costs what it should and can be run by a small team. This module introduces the Azure and AWS Well-Architected frameworks, then looks at each of their pillars and ends with how to review an existing design.

## Lesson 1: The Azure and AWS Well-Architected frameworks

A **well-architected framework** is a set of design principles and questions from a cloud provider that helps you judge whether a workload is built well. It is guidance, not a certification of the workload.

### Key ideas
- The **Azure Well-Architected Framework** has five pillars: **Reliability**, **Security**, **Cost Optimization**, **Operational Excellence** and **Performance Efficiency**.
- The **AWS Well-Architected Framework** has six pillars: Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization and **Sustainability**. The two frameworks overlap heavily, so what you learn for one carries over.
- A **workload** is a collection of resources that together deliver a business capability, such as an online store. You review a workload, not a whole subscription.
- Each pillar has **design principles** and **trade-offs**. Improving one pillar often costs another. Extra redundancy raises reliability and cost. Strong security controls can add friction and operations work.
- Good design starts from **requirements**: how much downtime is acceptable, how fast must it respond, what data is sensitive, what is the budget, and who runs it. Without them, there is nothing to judge a design against.
- Both providers offer tools: **Azure Well-Architected Review** (an assessment questionnaire) and **Azure Advisor**, and the **AWS Well-Architected Tool** in the console, which records answers, risks and improvement plans.
- The frameworks are used for design reviews before launch, regularly afterwards, and before major changes.

### In practice
- Ask the same opening questions of any design: what does it do, who uses it, what happens if it fails, what data does it hold, and how much does it cost per month?
- Write the workload's requirements in one page before reviewing: availability target, recovery time, data sensitivity, expected load and budget.
- Use Azure Advisor for quick, concrete findings:

```bash
az advisor recommendation list --category HighAvailability -o table
az advisor recommendation list --category Security -o table
```

### Common mistakes
- Treating the framework as a checklist to tick, not as questions to think about.
- Reviewing without written requirements, so everything seems fine.
- Chasing every recommendation. Some cost more than the risk they remove.
- Reviewing once and never again.
- Believing a design that works on day one is well-architected.

### Key terms
- **Pillar**: one area of design quality, such as reliability or security.
- **Workload**: the set of resources that delivers one business capability.
- **Trade-off**: a case where improving one quality weakens another.
- **Design principle**: a general rule that guides good decisions in a pillar.

## Lesson 2: Reliability and performance

**Reliability** is the ability of a workload to do its job and recover from failure. **Performance efficiency** is the ability to meet demand with the right resources.

### Key ideas
- **Availability** is usually stated as a percentage of time the service works. Each extra "nine" cuts the allowed downtime sharply. For example, 99.9% allows around 8.8 hours of downtime a year, while 99.99% allows around 53 minutes. Agree a target with the business, because each step costs more.
- A **service level agreement (SLA)** is the provider's promise for one service. The availability of a whole solution is lower than any single part when the parts depend on each other in a chain, because the failure chances combine. Redundant parts in parallel raise it.
- **Remove single points of failure.** Use more than one instance behind a load balancer; use **availability zones** (separate datacenters in one region) for zone-level failures; use more than one region only when the requirements justify the cost.
- Define **RTO** (recovery time objective: how long you can be down) and **RPO** (recovery point objective: how much data you can lose). They set the choice between backup and restore, a warm standby, or active-active in two regions.
- **Design for failure.** Use health probes, automatic restarts, retries with back-off for temporary errors, and timeouts, so a slow dependency does not bring everything down. Test failure on purpose.
- **Performance:** pick the right size and service, use caching and a content delivery network for repeated reads, scale out automatically for load, and put data close to users. Measure with a baseline, then load test before launch, because guesses about capacity are often wrong.
- **Scale up** (a bigger instance) is simple but has a limit. **Scale out** (more instances) needs a design where instances do not keep unique local state.

### In practice
- Spread VMs across zones when creating a scale set:

```bash
az vmss create --resource-group rg-app --name vmss-web \
  --image Ubuntu2204 --instance-count 3 --zones 1 2 3 \
  --vm-sku Standard_D2s_v5 --admin-username azureuser --generate-ssh-keys
```

- Add an autoscale rule on CPU:

```bash
az monitor autoscale create --resource-group rg-app --resource vmss-web \
  --resource-type Microsoft.Compute/virtualMachineScaleSets \
  --name autoscale-web --min-count 3 --max-count 9 --count 3
az monitor autoscale rule create --resource-group rg-app --autoscale-name autoscale-web \
  --condition "Percentage CPU > 70 avg 10m" --scale out 1
```

- Compute the downtime each target allows: 365 days x 24 hours x (1 - target). Use the result to talk about cost with the business.
- Test a restore from backup. A backup that has never been restored is an assumption.

### Common mistakes
- Putting every instance in one zone and calling it highly available.
- Quoting a high SLA for a design with a single database instance.
- Setting RTO and RPO without ever testing recovery.
- Scaling up a VM to fix a design that needs scaling out.
- Skipping load tests, then finding limits in production.

### Key terms
- **Availability**: the share of time a service works.
- **SLA**: a provider's availability commitment for a service.
- **RTO / RPO**: the maximum acceptable downtime and data loss.
- **Availability zone**: an isolated datacenter location inside a region.

## Lesson 3: Security and cost pillars

Security and cost often pull in opposite directions, and both must be designed in from the start, not added at the end.

### Key ideas
- **Security** principles recur across both frameworks: **least privilege**, **defense in depth** (several layers, so one failure is not fatal), **zero trust** (verify explicitly, assume breach), encrypt data at rest and in transit, and protect and monitor identities as the main perimeter.
- Apply them concretely: use managed identities instead of stored passwords; keep secrets in Key Vault or Secrets Manager; no public management ports; private endpoints for data services; network segmentation with NSGs; MFA for all administrators; logging and alerting turned on; and policy to enforce the rules.
- Classify the **data**. A design holding payment or health data needs stronger controls than one holding public content.
- **Cost optimization** is about spending on what delivers value. Principles: choose the right size and service, scale to demand, turn off what is not needed, use commitments for steady load, and measure cost per business unit (for example per order) so you notice when it rises.
- **Trade-offs**: a design with two regions, private networking and a premium database may be the right answer for a payments system and a wasteful one for an internal wiki. Say so in the review, and tie each cost to a requirement.
- Both pillars depend on **visibility**: tags, budgets, logs and dashboards from earlier modules.
- Consider **sustainability** (AWS's sixth pillar, and a theme in Azure guidance): right-sized, well-utilized resources use less energy as well as less money.

### In practice
- Check the main security exposures of a workload:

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

### Key terms
- **Defense in depth**: layered controls so one failure is not fatal.
- **Zero trust**: verify every request and assume a breach may already exist.
- **Least privilege**: giving only the access needed.
- **Egress**: data leaving the provider's network, usually billed.

## Lesson 4: Operational excellence

**Operational excellence** is about how a workload is built, deployed, monitored and improved, so a small team can run it safely.

### Key ideas
- **Automate**. Define infrastructure as code (Bicep, ARM templates, Terraform or CloudFormation) and deploy through a pipeline, so environments are repeatable and changes are reviewed. Manual portal changes cause drift and mistakes.
- **Small, reversible changes.** Release often in small steps with a way back (deployment slots, blue-green or canary releases) instead of rare, large, risky releases.
- **Observe**. Collect metrics, logs and traces; define what healthy looks like; alert on symptoms users feel (errors, latency) as well as resource limits; and write down who responds.
- **Prepare for failure.** Keep runbooks, practise incident response and recovery, and learn from each incident with a blameless review.
- **Standardize**: naming, tags, landing zones, policy and common templates reduce decisions and surprises.
- **Document** the architecture, dependencies and decisions. A design only its author understands is a risk.
- Operations is also **people and process**: clear ownership, on-call arrangements that do not burn people out, and time to pay down technical debt.

### In practice
- Deploy a template with a what-if preview, so you see changes before they are applied:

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

### Key terms
- **Infrastructure as code**: describing infrastructure in files that are versioned and deployed automatically.
- **Drift**: differences between the real environment and its definition.
- **Blue-green deployment**: running old and new versions side by side and switching traffic.
- **Observability**: the ability to understand a system's state from its metrics, logs and traces.

## Lesson 5: Reviewing an architecture

A review compares a design with the requirements and the pillars, then reports the gaps, the risks and the fixes in an order that helps the decision-makers.

### Key ideas
- **Start with the requirements and the diagram.** What is the workload for, who uses it, how critical is it, what are the availability, recovery, security and budget needs? Then trace the request path from the user to the data and back, naming each component.
- **Walk through each pillar** and ask the pillar's questions of every layer. Typical questions: Is there a single point of failure? What happens if a zone or an instance fails? How are users and services authenticated? Where is data encrypted? What is monitored? What does it cost and what would reduce it? How is it deployed and recovered?
- A classic **three-tier** design has a web tier, an application tier and a data tier. Common findings: all tiers in one subnet with no segmentation, one database instance with no replica or tested backup, public IP addresses on application or database servers, secrets stored in configuration files, no autoscaling, no monitoring, and manual deployment.
- For each finding, record: the **pillar**, the **risk** (what could go wrong and how badly), the **evidence** (where you saw it), the **fix** and the **effort**.
- **Rank by risk and effort.** Fix high-impact, easy problems first. Be honest that some fixes need a decision on budget or acceptable risk.
- Be **specific and fair**. "Improve security" is not useful. "Remove the public IP from the database VM and use a private endpoint" is. Also say what the design does well.
- A review is advice. The workload owner decides which risks to accept, and the decision should be recorded.

### In practice
- Use a simple table in your report:

| Pillar | Finding | Risk | Fix | Priority |
|---|---|---|---|---|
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

### Key terms
- **Three-tier architecture**: a design with web, application and data layers.
- **Finding**: a gap between the design and good practice, with its risk.
- **Risk acceptance**: a recorded decision to leave a known risk unfixed.
- **Remediation plan**: the ordered list of fixes with owners.

## Lesson 6: Running a Well-Architected Review and building a backlog

Lesson 5 showed how to review a design on your own. In a real team you rarely review alone. A Well-Architected Review is a structured session where the people who built the workload answer the framework's questions, and the output is a ranked list of work. This lesson covers the tools that guide that session and how to turn the answers into a backlog the team will actually do.

### Key ideas
- A review is a **conversation with the workload team**, not an audit done to them. The architect, an operations lead, a security contact and the product owner should all be in the room, because each pillar has questions only one of them can answer.
- Both clouds give you a guided tool. Microsoft publishes a **Well-Architected Review** assessment on Microsoft Learn that asks questions per pillar and produces recommendations. AWS offers the **AWS Well-Architected Tool**, where you define a workload, answer questions for each pillar and get an improvement plan.
- The AWS tool groups its findings as **high risk issues** and **medium risk issues** and lets you save a **milestone**: a snapshot of your answers at a point in time, so you can show progress after the fixes.
- Azure also has **Azure Advisor**, which gives automated recommendations grouped by reliability, security, cost, operational excellence and performance. Treat Advisor as evidence for the review, not a replacement for the conversation, because it cannot know your business requirements.
- Scope the review before you start. Pick **one workload** with a clear boundary (for example, the customer web shop and its database), agree the availability, recovery and cost targets, and note what is out of scope.
- The output is a **backlog**: each finding becomes a work item with an owner, a pillar, a risk rating and a rough effort. A report nobody turns into tickets changes nothing.
- Reviews are **repeated**. Run one at design time, again before launch, and then on a schedule or after a major change.

### In practice
- Prepare a one-page workload summary: what it does, who uses it, the targets, and an architecture diagram. Share it before the session so the time is spent on questions, not explanations.
- During the session, record each answer with its **evidence** (a screenshot, a resource ID, a policy name) so the findings can be checked later.
- Pull Advisor recommendations for the scope and compare them with the review answers:

```bash
az advisor recommendation list --resource-group rg-webshop --output table
```

- If you use AWS, list your workloads and the milestones you saved:

```bash
aws wellarchitected list-workloads
aws wellarchitected list-milestones --workload-id <workload-id>
```

- Turn the findings into tickets. A useful ticket reads: "Add a zone-redundant replica for the orders database. Pillar: Reliability. Risk: high. Effort: 3 days. Owner: data team." Sort by risk first, then by effort, and put quick, high-impact fixes at the top.
- Agree which risks are **accepted** instead of fixed, write down who accepted them and when to look again, and schedule the follow-up review.

### Common mistakes
- Running the session with only architects, so operations and security questions get guessed.
- Reviewing a vague scope such as "the whole platform", which produces findings nobody owns.
- Treating tool scores as the goal. A perfect score on the wrong requirements is still the wrong design.
- Producing a document and no backlog items.
- Never repeating the review, so the findings go stale as the workload changes.

### Key terms
- **Well-Architected Review**: a structured session that assesses a workload against the framework's pillars.
- **Milestone**: a saved snapshot of review answers in the AWS Well-Architected Tool, used to show progress.
- **Azure Advisor**: an Azure service that gives automated best-practice recommendations for your resources.
- **Backlog**: the ordered list of work items that come out of the review.
- **Accepted risk**: a known finding the owner chooses not to fix, recorded with a reason and a review date.
