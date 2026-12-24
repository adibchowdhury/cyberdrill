# Module 66: Cost Optimization and Rightsizing

Module 65 taught you to see and allocate cloud spend. This module is about reducing it without hurting the business. Compute is usually the largest line on a cloud bill, so it is where most savings are found. You will learn to find waste, rightsize virtual machines from measured data, commit to usage for a discount, use spare capacity for the right workloads, and make optimization a routine instead of a one-off clean-up.

## Lesson 1: Finding waste

Picture a company called Northwind Logistics, whose monthly Azure bill has crept up for six months while the number of customers has barely changed. Nobody made one big mistake. The bill grew through small things: a test server left running, a disk that outlived the machine it belonged to, a development environment that runs all night. The finance manager asks you to cut the bill without breaking anything. This lesson teaches the first step, which is finding spend that buys nothing useful. By the end you should be able to name the common kinds of waste, explain why a "shut down" machine can still cost money, and list waste safely using the command line.

### What waste looks like

**Waste** is spend that gives the business nothing in return. In practice it comes in three forms. The first is the **idle resource**: something that is running and billed but does almost no work, such as a virtual machine whose processor sits at 1% for weeks. The second is the **orphaned resource**: something left behind when what used it was deleted. When you delete a virtual machine in Azure, its data disk is not always deleted with it, and an unattached managed disk keeps billing every month. Unused public IP addresses, old snapshots and load balancers with no servers behind them behave the same way. The third form is **capacity that is only needed part of the day**. A development environment that people use for ten hours a day but that runs for twenty-four is paying for fourteen hours of nothing.

None of these shows up as an error. Everything works, so nobody looks. That is why finding waste has to be a deliberate task with data behind it.

### Why a stopped machine can still be billed

This is the most common surprise for people new to cloud billing. A virtual machine has a power state, and the state decides what you pay. Microsoft's documentation lists them. A VM that is **Running** is billed. A VM that you shut down from inside its own operating system, by clicking Shut down in Windows for example, ends up **Stopped**, which Azure describes as allocated on a host but not running. That state is still billed for compute, because Azure keeps the hardware reserved for you. Only a VM that is **Stopped (Deallocated)** has released its hardware, and compute billing stops. You reach that state by stopping the VM from the Azure portal, the CLI or PowerShell, which tells the platform to deallocate it.

Deallocating does not stop everything. The disks attached to the VM keep billing, because their data is stored. A public IPv4 address also keeps billing: Standard SKU addresses are always static and stay with the VM, and public IPv4 addresses carry a charge. The older Basic SKU addresses could be dynamic and were released on deallocation, but Microsoft retired the Basic SKU on 30 September 2025. So "stopped" saves the compute charge, not the whole cost.

### Look at data over a representative period

Before you call something idle, you need measurements. A single quiet afternoon proves nothing: a server that runs a payroll job once a month looks idle for twenty-nine days. Use at least two weeks of utilisation data, and a full month for a workload with month-end peaks. **Utilization** here means how much of the resource's capacity is used, usually as an average and a peak. A VM with a low average and a low peak is a candidate. A VM with a low average and a high peak is working, just not all the time.

Tags from the previous module help here. A resource that is tagged with an owner tells you whom to ask. Deleting something you do not understand is how a cost saving turns into an outage, so the owner's agreement is part of the method, not a courtesy.

### The order of optimization

Cost work has a natural order, and following it protects you from mistakes. First remove what is not needed. Then shrink what is oversized. Then schedule what is not needed all day. Only after those three steps do you commit to a discount for what is left. If you buy a commitment first, you lock in the waste: you have prepaid for the capacity you should have deleted. The rest of this module follows that order. Each step makes the next one safer, because a smaller, tidier estate is easier to measure and to commit to.

A practical way to start is a one-hour review with the owner of each subscription. Walk through the cost analysis view together, ask about each large or unfamiliar line, and write down what each person says they will check. Many items are explained in a minute, and the rest become your list of candidates.

### In practice

- Northwind's team starts with the cheapest wins. This command lists unattached managed disks. A disk whose `diskState` is `Unattached` is not used by any VM:

```bash
az disk list --query "[?diskState=='Unattached'].{name:name, rg:resourceGroup, sizeGb:diskSizeGb, sku:sku.name}" -o table
```

- The same idea for public IP addresses. An address with no `ipConfiguration` is not attached to anything:

```bash
az network public-ip list --query "[?ipConfiguration==null].{name:name, rg:resourceGroup, sku:sku.name}" -o table
```

- The AWS equivalent lists EBS volumes in the `available` state, meaning they exist but are not attached to an instance:

```bash
aws ec2 describe-volumes --filters Name=status,Values=available \
  --query "Volumes[].{Id:VolumeId,SizeGb:Size,Type:VolumeType}" --output table
```

- Deallocate a development VM at the end of the day instead of just shutting it down inside the guest:

```bash
az vm deallocate --resource-group rg-dev --name vm-dev-01
```

- Before deleting anything, snapshot it or tag it for deletion, tell the owner, and wait a set period. Deleting a disk or snapshot cannot be undone.

### Common mistakes

- Judging a VM by one quiet afternoon of metrics.
- Shutting a VM down from inside the guest operating system and assuming billing stopped.
- Deleting "unused" resources without asking the owner, then breaking a monthly job.
- Buying commitments before cleaning up, so the waste is now prepaid.
- Ignoring small items. Many forgotten disks and IP addresses add up.

### Key ideas

- Waste is idle resources, orphaned resources and capacity that runs when nobody needs it.
- Only a deallocated VM stops compute billing. Disks and static IP addresses keep billing either way.
- Decide from measured utilisation over a representative period, and ask the owner before deleting.
- Work in order: remove, shrink, schedule, then commit.

### Key terms

- **Idle resource**: a running resource with almost no useful load.
- **Orphaned resource**: a resource left behind when what used it was deleted, such as an unattached disk.
- **Deallocate**: stop an Azure VM so compute billing ends and the hardware is released.
- **Utilization**: how much of a resource's capacity is actually used, such as average and peak CPU.

## Lesson 2: Rightsizing VMs

Northwind has deleted its orphaned disks, and the bill drops a little. The larger cost is the virtual machines themselves. When the web application was first deployed, an engineer picked a large VM size "to be safe", and nobody has revisited it since. The machine works, so it is never questioned, and it bills at the rate of a much bigger workload every hour. **Rightsizing** means matching a resource's size to what the workload really needs. By the end of this lesson you should be able to read utilisation data correctly, explain why memory is the metric people forget, use the recommendation tools without trusting them blindly, and carry out a resize safely.

### What a VM size is made of

A VM size is a fixed bundle: a number of virtual CPUs, an amount of memory, limits on disk and network speed, and an hourly price. Sizes are grouped into **families** built for different jobs. General purpose sizes balance processor and memory. Compute optimized sizes give more processor per unit of memory. Memory optimized sizes give a lot of memory, which suits databases and caches. Burstable sizes run at a low baseline and can spend saved-up credit to burst for short periods, which suits servers that are quiet most of the time. Within one family, the smaller size costs less, and the saving is roughly proportional to the size, so the current price list tells you what a change is worth.

Choosing the family matters as much as the size. A database that needs memory but little processor can be cheaper on a memory optimized size with fewer vCPUs than on a general purpose size that has more vCPUs than it will ever use.

### Reading the metrics: average and peak

To decide whether a VM is oversized, you look at how much of its capacity it uses over time. The average alone is misleading. Consider two machines that both average 5% CPU. The first stays between 3% and 8% all day, with a brief climb to 40%. The second sits near zero all day and climbs to 95% for ten minutes every night during a batch job. The first is clearly oversized. The second is not, because shrinking it would make the night job run slowly or fail. So look at both the average and a high **percentile**, such as the 95th, which is the value that 95% of readings fall below. The percentile ignores rare one-off spikes without ignoring regular peaks.

### The metric people forget: memory

CPU figures are available for every VM because the platform can observe the processor from outside. Memory is different. The platform cannot see how much memory a guest operating system is really using, so memory and disk-space metrics come from an **agent** running inside the VM, such as the Azure Monitor Agent, or the CloudWatch agent on AWS. If you rightsize on CPU alone, you may shrink a VM that is using nearly all its memory, and the application starts swapping to disk or crashing. Install and confirm the agent before you judge memory, and give it time to collect data.

### Using Advisor and Compute Optimizer

You do not need to analyse every machine by hand. **Azure Advisor** is a service that analyses your usage and gives recommendations in five areas, including cost. For cost, it flags VMs that look underused and suggests a smaller size or a shutdown, with an estimated saving. **AWS Compute Optimizer** does the same for EC2 instances. Treat these as a starting list, not as orders. They base the advice on the data they have, and they cannot know that this server is busy only in the last week of the quarter, or that its owner is about to double its workload. Check each recommendation against the real peaks and the business calendar before acting.

### Making the change safely

Resizing a VM is a disruptive change. Microsoft's documentation warns that changing the size of a running VM restarts it, and in some cases the VM must be deallocated first, for example when the new size is not available on the hardware cluster that currently hosts it. Deallocating also releases any dynamic IP addresses assigned to the VM, which Microsoft's resize page warns about, so check addresses after the change. So schedule the resize in a maintenance window, test the same change on a non-production copy first, and write down a rollback step, which is simply resizing back. For workloads whose load rises and falls, consider scaling out and in automatically with more small instances, instead of keeping one permanently large machine. You will meet that approach in the scaling modules.

### In practice

- Northwind's web VM shows an Advisor recommendation. Start by listing the cost recommendations:

```bash
az advisor recommendation list --category Cost -o table
```

- Before accepting it, pull a week of CPU data. This command asks Azure Monitor for the maximum and average of `Percentage CPU` per hour, going back seven days:

```bash
az monitor metrics list --resource <vm-resource-id> --metric "Percentage CPU" \
  --interval PT1H --aggregation Maximum Average --offset 7d -o table
```

- Check which sizes the VM can be resized to without being deallocated, then resize it:

```bash
az vm list-vm-resize-options --resource-group rg-app --name vm-app-01 -o table
az vm resize --resource-group rg-app --name vm-app-01 --size Standard_D2s_v5
```

- If the target size is not in the list, the VM must be deallocated first, so plan a longer outage.
- Record the old size, the new size, the metrics you based the change on, and the rollback step in the change record.

### Common mistakes

- Following an Advisor recommendation without checking peaks or memory.
- Resizing production during business hours.
- Rightsizing based on CPU alone for a memory-bound application.
- Downsizing a VM that has a reservation, which can strand the commitment (see the next lesson).
- Never revisiting sizes. Workloads change, so rightsizing is recurring.

### Key ideas

- A VM size sets vCPUs, memory, limits and price. The family matters as well as the size.
- Judge by average and a high percentile together, and include memory, which needs an agent inside the VM.
- Advisor and Compute Optimizer give starting points that you must check against real peaks.
- A resize restarts the VM, so do it in a maintenance window, test first and keep a rollback.

### Key terms

- **Rightsizing**: matching resource size to measured need.
- **VM family**: a group of sizes tuned for a purpose, such as general purpose or memory optimized.
- **Percentile (P95)**: the value that 95% of readings fall below, used to ignore rare spikes without ignoring regular peaks.
- **Azure Advisor**: Azure's recommendation service for cost, reliability, security, performance and operational excellence.

## Lesson 3: Reservations and savings plans

With the waste removed and the machines rightsized, Northwind is left with a core of servers that run all day, every day, and will for years: the application servers and the database. The pay-as-you-go price is the most flexible way to buy compute and also the most expensive. Providers offer a lower price in return for a **commitment**: you promise to use a certain amount for one or three years, whether or not you end up needing it. By the end of this lesson you should be able to describe the two kinds of commitment, explain the trade-off between them, and say when a commitment is a good idea and when it is a trap.

### Paying for a promise

A commitment works like a mobile phone contract compared with pay-as-you-go credit. You accept a fixed obligation, and the provider gives you a lower rate. The risk is entirely yours: if your usage falls, the obligation stays. That is why the sequence in the first lesson puts commitments last, and why a forecast should be written down and challenged before any purchase. You commit only to the baseline you are sure about, after waste is gone and sizes are right. A sensible test is to ask whether you would still want this exact capacity if you were buying it for the first time today. If the answer is no, fix it before you commit.

### Reservations: a promise about a specific thing

An **Azure Reservation** commits you to a specific resource configuration for one or three years. Microsoft's documentation gives the example of committing to a particular VM size in a particular region for a year. In return you get a discount against the pay-as-you-go price. You do not attach a reservation to a VM. It is a billing discount that is matched automatically against usage that fits its attributes. If a matching VM runs that hour, the discount applies. If nothing matching runs, the hour is paid for and wasted. Reservations exist for more than VMs, including databases such as Azure SQL and Cosmos DB, and for storage.

### Savings plans: a promise about spend

An **Azure savings plan for compute** is a different kind of promise. Instead of naming a resource, you commit to spending a fixed amount per hour, for example five dollars an hour for three years, on eligible compute. Each hour, eligible usage is charged at the discounted savings-plan rate until the hourly amount is used up, and anything beyond that is charged at the normal rate. The discount is usually smaller than a reservation's, but the plan is flexible: it applies across VM sizes, families and regions, and across several compute services. If Northwind moves a workload to a different size or region, the plan follows the spend.

AWS has equivalents. **Reserved Instances** work like reservations. **Savings Plans** work like Azure's, in two kinds: Compute Savings Plans, which are the most flexible, and EC2 Instance Savings Plans, which are tied to an instance family in a region.

| Option | Flexibility | Typical fit |
| --- | --- | --- |
| Pay-as-you-go | Highest | New, spiky or short-lived workloads |
| Savings plan | Medium | Steady compute that changes size or region |
| Reservation | Lowest | Steady, well-known VMs or databases |

Discounts grow with a longer term and, on some products, with paying upfront. The percentages differ by service, size, region and operating system, so use the provider's pricing calculator and never quote a fixed percentage in a proposal.

### Using the licences you already own

For a team that runs Windows, **Azure Hybrid Benefit** can be one of the largest savings. If your organisation already owns eligible Windows Server or SQL Server licences with Software Assurance or a qualifying subscription, you can apply them to Azure VMs and stop paying the licence part of the price. It can be combined with reservations. The licence terms are detailed, so check them before you rely on the saving. Your licensing team or reseller can confirm which licences you own and whether they qualify, and the answer should be recorded in the proposal so that the saving can be audited later.

### When not to commit

Commit only for steady-state work that runs most of the time. Do not commit for a workload that is spiky, planned for retirement or about to be moved to containers or a different region. If the matching usage disappears, you still pay. Microsoft's documentation says reservations can be exchanged or refunded in limited cases, and the rules are changing: reservations bought on or after 1 February 2027 are not eligible for exchange when the service is covered by savings plans, and total cancelled commitment is capped at 50,000 US dollars in a rolling 12-month window for a billing profile or enrolment. Read the current policy before buying rather than assuming you can escape. Finally, give every commitment an owner who watches its **utilization**: a reservation that is used only 60% of the time is wasting money, and without an owner nobody notices.

### In practice

- Follow the order: clean up, rightsize, then commit to the baseline you are sure about, and leave the variable part on pay-as-you-go.
- Review recommendations in the Azure portal under Cost Management, in the Reservations and Savings plans pages, and in AWS Cost Explorer under Savings Plans recommendations. They are calculated from your past usage.
- Compare the options in a short table, like the one above, before proposing a purchase to finance.
- Track the utilisation of each commitment monthly and put the end date in a calendar.

### Common mistakes

- Reserving before rightsizing.
- Committing to three years for a system planned for retirement in one.
- Assuming a reservation can be moved to any resource. It matches specific attributes.
- Forgetting Azure Hybrid Benefit, which may save more than expected.
- Buying with no owner who tracks usage of the commitment.

### Key ideas

- A commitment trades flexibility for a lower price, and the risk of unused capacity is yours.
- A reservation is tied to a specific configuration. A savings plan is a fixed hourly spend that applies flexibly.
- AWS offers Reserved Instances and Savings Plans with the same split.
- Commit only to steady baseline work, after cleaning up and rightsizing, and track utilisation.

### Key terms

- **Reservation**: a one- or three-year commitment to specific resources for a discount.
- **Savings plan**: a commitment to an hourly spend, applied flexibly.
- **Commitment utilization**: the share of a commitment actually used.
- **Azure Hybrid Benefit**: using existing eligible licenses to reduce Azure prices.

## Lesson 4: Spot capacity and when to use it

Northwind also runs work that is not part of the steady baseline. Every night an image-processing job converts the day's photos, and the test team runs automated build agents whenever developers push code. This work can start late, can be split into small pieces and can be repeated if it fails. For work like that there is a third way to buy compute, and it is much cheaper, with one catch. **Spot** capacity is spare provider capacity sold at a deep discount, and the provider can take it back. By the end of this lesson you should be able to explain what an eviction is, decide which workloads suit Spot, and design a job that survives being interrupted.

### Why spare capacity is cheap

Cloud providers keep more hardware than they sell at any moment, so that customers can create machines on demand. Capacity that is not currently used earns nothing, so providers sell it at a reduced price to customers who accept that it is not reliable. **Azure Spot VMs** and **AWS Spot Instances** are the two offerings. The discount compared with pay-as-you-go is large but is not fixed, because it changes with size, region and time. The price you pay is the discounted price in force while the machine runs, not a guaranteed rate.

### What eviction means

The catch is **eviction**. When Azure or AWS needs the capacity back, it removes your Spot machine. The warning is short. Azure's documentation says Spot VMs are evicted with 30 seconds' notice, and that a notification inside the VM through Azure Scheduled Events is delivered on a best-effort basis up to 30 seconds before. On AWS, Spot Instances receive an interruption notice two minutes before. There is no service level agreement for Spot availability, and a Spot request can also fail to get capacity in the first place.

In Azure you choose what eviction does. With the **Deallocate** policy, which is the default, the VM is stopped and deallocated and its disks remain, so you can start it again later if capacity is available, but the disks keep billing. With the **Delete** policy, the VM and its disks are removed. You can also set a maximum price you will pay. If you set it to -1, you accept paying up to the normal on-demand price, which means the VM can only be evicted for capacity reasons and not because the Spot price rose.

### Which workloads fit

The test is simple: can the work stop at any moment and carry on later without harm? Good fits are **fault-tolerant, interruptible and stateless** workloads: batch processing, image or video rendering, continuous integration build agents, test environments, big data jobs and extra worker nodes in a cluster that can lose some members. Northwind's nightly image conversion is a good fit because each photo is an independent unit of work.

Poor fits are anything that has to stay up or holds state that exists only on that machine: a domain controller, a production database, a single web server with no copy, or a job that cannot resume after a stop. Putting these on Spot saves money until the first eviction, then costs an outage. A useful check is to ask what the business would notice if the machine vanished at a random moment. If the answer is nothing, or a short delay, Spot is a candidate. If the answer is lost orders or locked-out users, it is not.

Many teams start with the most disposable work they have, such as build agents, prove the pattern there, and only then move other batch work across. Each step gives you evidence about how often eviction happens in your region and size, and how well your retry logic copes with it.

### Designing for eviction

You make Spot work by assuming the machine will disappear. Save progress regularly, which is called **checkpointing**, so that a restarted job continues from the last save rather than from the start. Keep important data in storage outside the VM, never only on its local disk. Feed work through a queue, so that a task taken by a machine that vanishes returns to the queue and is picked up by another. Finally, mix Spot with regular capacity. A scale set can hold both kinds of machine in one group, so if all the Spot machines are evicted at once, the service continues on the regular ones, only slower.

### In practice

- Create an Azure Spot VM from the CLI. `--priority Spot` makes it a Spot VM, `--max-price -1` accepts up to the on-demand price, and `--eviction-policy Deallocate` keeps the disk when evicted:

```bash
az vm create --resource-group rg-batch --name vm-batch-01 \
  --image Ubuntu2204 --size Standard_D4s_v5 \
  --priority Spot --max-price -1 --eviction-policy Deallocate \
  --admin-username azureuser --generate-ssh-keys
```

- In AWS, request Spot capacity through an Auto Scaling group with a mixed instances policy, or with the `--instance-market-options` setting on `aws ec2 run-instances`.
- Test eviction deliberately in a non-production environment to prove that the job resumes. A design that has never been interrupted is untested.

### Common mistakes

- Putting a stateful or customer-facing system on Spot with no fallback.
- Keeping important data only on the Spot VM's local disk.
- Assuming the discount is fixed. It changes.
- Ignoring that a deallocated Spot VM's disks still cost money.
- Using Spot with no checkpointing, so every eviction restarts a long job from zero.

### Key ideas

- Spot capacity is spare capacity sold cheaply that the provider can reclaim at short notice, with no availability guarantee.
- Azure gives about 30 seconds' notice and AWS two minutes. Azure lets you choose Deallocate or Delete on eviction.
- Use Spot for interruptible, stateless, fault-tolerant work, never for systems that must stay up.
- Design for eviction with checkpoints, external storage, queues and a mix of regular capacity.

### Key terms

- **Spot capacity**: spare provider capacity sold at a discount and reclaimable at short notice.
- **Eviction**: the provider taking a Spot VM back.
- **Checkpointing**: saving progress regularly so a job can resume.
- **Interruptible workload**: work that tolerates being stopped.

## Lesson 5: Making optimization routine

Northwind's first clean-up worked: the bill fell. Three months later it has started to rise again. A developer created a large test VM and forgot it, a project ended and left its disks, and a new service was launched with generous sizes. The savings did not last because nothing made them last. One clean-up saves money for a month. A routine keeps it saved. By the end of this lesson you should be able to describe a repeatable optimization cycle, automate its easy parts, record each saving properly and report results honestly.

### A cycle, not a project

Treat optimization as a loop of steps that repeats. First **measure**: look at spend by service, owner and environment, and at utilisation. Then **recommend**: list the candidate savings with an estimate. Then **review** each one with the resource owner, who knows things the data does not. Then **change**, in a controlled way. Then **verify** that the bill and the metrics moved as expected. Then start again. Monthly is a sensible rhythm for most teams, with a lighter look each week at anything that looks unusual. The review step is what keeps the work safe: it is where you learn that the "idle" server is the one that runs the quarterly report.

### Let automation do the easy parts

Many savings do not need a person at all once you set them up. Auto-shutdown schedules stop development machines each evening. Scale-in rules remove extra instances when load falls. Lifecycle policies move old data to cheaper storage tiers automatically. Azure Policy, which you learned in the governance module, can block oversized VM sizes in non-production subscriptions, so the waste is prevented rather than cleaned up. Each of these removes a recurring task and removes the chance that someone forgets it.

**Budgets and alerts** from the previous module cover the gaps between reviews. An anomaly alert on a sudden jump is often how a forgotten resource is found within days, not months.

### Owners, records and ranking

Every saving needs an owner and a short record: what changed, the estimated monthly saving, the risk and how to roll back. The record is what lets someone else understand the change later, and what lets you undo it if something goes wrong. When you have a list of possible savings, rank them by size and by risk, and start with the low-risk ones, such as deleting orphaned disks that the owner has confirmed or switching on auto-shutdown for development machines. Leave changes to production sizes until you have built trust and have good data. The largest saving is not always the best place to begin.

### Report what was achieved

The tools estimate savings using list prices, and your actual prices may differ because of discounts and agreements. So report **realized** savings, meaning the difference you can see on the real bill after the change, and not only the estimate. If an estimated 800 dollars a month did not appear on the next invoice, find out why. It might be that usage grew elsewhere, or the resource was recreated. Reporting estimates as if they were achieved destroys trust with finance the first time someone checks.

### Cost is not the only goal

Never trade reliability or security for a small saving. A VM sized so tightly that it falls over at the month-end peak costs more in lost work than it saves in fees. Turning off logging in a security workspace to reduce ingestion removes the evidence you need during an incident. Optimization means spending the right amount, not the smallest amount. Before you change anything that touches resilience, security or logging, ask the owner what failure would cost and make sure the saving is worth that risk.

### Making it stick across teams

A routine only works if people share it. Put the review on the calendar with the owners of each subscription invited, so that the people who can say yes or no are in the room. Keep a single list of proposed, approved, done and rejected savings that anyone can read. When a saving is rejected, record the reason, because the same idea will come back next quarter and the answer should not have to be rediscovered. Publish the realised totals every month in a short note to finance and engineering. Teams that can see their own cost and the savings they achieved tend to look after it, which is cheaper than any tool.

It also helps to give new projects a cost expectation when they start. If the design review says a service should cost about a given amount a month, then a bill far above that is a prompt to investigate, not a surprise at the end of the quarter.

### In practice

- Turn on auto-shutdown for a development VM. This schedules a shutdown at 19:00 (the time is in UTC unless your configuration says otherwise):

```bash
az vm auto-shutdown --resource-group rg-dev --name vm-dev-01 --time 1900
```

- Tag resources with an owner and an environment, so the review knows whom to ask:

```bash
az tag update --resource-id <resource-id> --operation merge --tags owner=web-team env=dev
```

- A one-page proposal for finance has the current monthly compute cost, each proposed saving with its estimate and risk, the order of work, what was measured and over what period, and what is not being changed and why.
- After each change, check the next bill and the metrics, and note the result.

### Common mistakes

- Treating optimization as a one-off project.
- Reporting estimated savings as if they were achieved.
- Cutting production capacity first because it saves the most.
- Making changes without an owner's agreement or a rollback plan.
- Chasing tiny savings while the largest costs go unexamined.

### Key ideas

- Optimization is a cycle of measuring, recommending, reviewing with the owner, changing and verifying, repeated regularly.
- Automate shutdown schedules, scale-in, lifecycle rules and policy so savings last without effort.
- Record an owner, saving, risk and rollback for every change, and start with low-risk ones.
- Report realised savings from the bill, and never give up reliability or security for a small saving.

### Key terms

- **Optimization cycle**: the repeating process of measuring, changing and verifying.
- **Realized saving**: a saving confirmed on the actual bill.
- **Auto-shutdown**: a schedule that stops a VM at a set time.
- **Anomaly alert**: a notification of unusual spend.

## Lesson 6: Savings plans versus reservations

The third lesson introduced both kinds of commitment. Now Northwind has a real estate of machines and has to decide what to buy: twelve database and application servers that never change, a group of web servers that are resized every few months, and a set of workloads that are moving to containers next year. One commitment type will not fit all of them. By the end of this lesson you should be able to choose between a reservation and a savings plan for each kind of workload, size a savings plan correctly, pick a scope and avoid letting a commitment go to waste.

### Discount against flexibility

Everything in this lesson comes from one trade-off. A **reservation** discounts one specific thing: a VM size family in a region, a database tier or a block of storage. It usually gives the deeper discount, and it breaks, in the sense that the discount stops matching, when you change the family or move region. A **savings plan** discounts an hourly amount of eligible compute spend, whatever that spend happens to be on. The discount is smaller, but the plan survives resizing, moving regions and, in Azure, changing between some compute services. Check the current terms for exactly which services each covers, because eligibility changes.

So for Northwind the twelve fixed servers are reservation candidates, because they will not change. The web servers, which are resized, suit a savings plan. The workloads moving to containers should stay on pay-as-you-go until the move is done, since neither commitment is safe.

### Using both together

You can hold both. Microsoft's documentation on choosing between them recommends a sequence that matches the first lesson: remove unused or oversized resources before buying any discount, then optimise existing commitments, and only then add new ones. Azure also applies discounts in a set order, matching reservations to the usage they fit first and letting a savings plan cover eligible spend that is left over. A common pattern follows from that. Reserve the machines you are sure will not change, and cover the rest of the steady baseline with a savings plan. Confirm the matching order in the current documentation before you rely on it for a forecast. If you buy a reservation for a machine that a savings plan already covers, the plan's hourly commitment may be left partly unused, so buy in steps and watch the utilisation figures after each purchase.

### Sizing a savings plan

A savings plan is sized in spend per hour, not in machines, and that makes the sizing easy to get wrong. If you commit to more per hour than your usage reaches in a quiet hour, you pay the difference for nothing. Suppose Northwind's eligible compute spend is never below 6 dollars an hour at night, averages 9 dollars across the day and peaks at 14 dollars. Committing 9 dollars would waste money every night, and committing 14 would waste it almost all the time. A commitment near the floor of 6 dollars is used every hour. The rule is to size to the floor of steady usage, not the average and never the peak. The extra usage above the commitment simply bills at normal rates, which is fine.

To find the floor, open cost analysis in Cost Management, group compute cost by hour or by day over several weeks, and look for the lowest level that is present almost all the time. That level is your baseline.

### Scope: who gets the discount

**Scope** decides which subscriptions can use a commitment. A commitment scoped to one subscription only discounts usage there. A shared scope can apply the discount to matching usage across a billing account or enrolment, which keeps utilisation high when teams grow and shrink. The choice also changes which team's invoice shows the saving, which can start arguments, so agree it with finance before buying. Whoever owns the commitment should also be the person who answers when utilisation drops, because the scope you pick determines whose usage fills it.

### Reading the terms, and the recommendations

Both Azure and AWS show the term, payment options and any exchange or cancellation rules in the purchase screen. Read them. Azure reservations have been exchangeable for another reservation, and refunds are allowed within limits the documentation states, but the exchange rule changes for purchases made on or after 1 February 2027 (see lesson 3). Do not assume a commitment can be cancelled. Both providers also show recommendations calculated from past usage. These assume the past predicts the future, so remove from your plan any workload you are about to migrate or retire.

### In practice

- Ask three questions about each workload. Will it run most hours for the whole term? Will its size family or region change? Is it moving to containers or serverless soon? Yes to the first and no to the others points to a reservation. Otherwise lean toward a savings plan, or stay on pay-as-you-go.
- Find the baseline in Cost Management as described above, and record the lowest steady hourly level you find.
- List the reservation orders, then open the portal to check how much of each was used in the last month:

```bash
az reservations reservation-order list -o table
```

- Add a calendar reminder 60 days before each commitment ends, so renewal is a decision and not an accident.
- Record each purchase with the term, scope, owner, hourly commitment or covered resources, and the review date.

### Common mistakes

- Sizing a savings plan to the average hourly spend, so quiet hours waste the commitment.
- Reserving a VM family and then rightsizing into a different family.
- Buying a commitment in one subscription's scope and wondering why it is not used elsewhere.
- Letting a commitment lapse unnoticed and paying pay-as-you-go prices.
- Treating the recommendation as an order instead of input.

### Key ideas

- A reservation gives the deeper discount for one specific configuration. A savings plan gives a smaller discount for flexible hourly spend.
- Reserve what will not change, cover the rest of the steady baseline with a savings plan, and keep unsettled work on pay-as-you-go.
- Size a savings plan to the floor of steady usage, not the average or peak.
- Choose the scope with finance, read the exchange and cancellation rules, and diarise the end date.

### Key terms

- **Discount versus flexibility**: the trade-off between a deeper discount and freedom to change.
- **Hourly commitment**: the fixed spend per hour a savings plan promises.
- **Scope**: the set of subscriptions or accounts a commitment may discount.
- **Baseline**: the usage level that is present almost all the time.

## Lesson 7: The hidden cost of logging and egress

Northwind's compute is now tuned, and the bill is still higher than the team expects. When they group cost by meter instead of by service name, two lines stand out that have nothing to do with virtual machines: one for log data brought into a workspace, and one for bandwidth. After compute, the next surprises on a cloud bill are often the data the machines produce and the data they move. By the end of this lesson you should be able to explain how log ingestion and **egress** are charged, find which logs are growing, and change the design or the settings to control both.

### How logging is charged

In Azure Monitor, a Log Analytics workspace charges for the data you bring in, billed per gigabyte, and for keeping it beyond a free retention period. The figure that matters is the volume of data **ingested**, meaning sent into the workspace. A noisy source can multiply it. An application that logs at debug level in production writes a line for every small step. A firewall that logs every allowed connection, not only denied ones, produces millions of lines a day. The log data about a small machine can easily cost more than the machine. AWS CloudWatch Logs has the same shape of pricing, with a charge for ingestion and a charge for storage.

### Controlling logs at the source

The cheapest log is the one you never collect. Lower the log level in production from debug to a level that records warnings and errors. Filter out events that no one will ever read. Use **data collection rules**, which you met in the monitoring modules, to send only the tables and columns you need instead of everything a machine can produce. For logs you rarely query but must keep, use the lower-cost options the platform provides, such as Basic or Auxiliary logs and archiving, and set a retention period per table, not one long period for everything. Retention costs grow with both volume and time, so ninety days for everything is much more expensive than ninety days for security logs and thirty for the rest.

A **commitment tier** for Log Analytics works like the compute commitments you have just studied. Microsoft's documentation describes tiers that start at 100 GB per day, with a lower price per gigabyte than pay-as-you-go and a 31-day commitment period, and that apply only to Analytics Logs. As before, size the tier to your steady volume, not to a peak day.

### What egress is and where it is charged

**Egress** means data leaving. Cloud providers generally do not charge for data coming in, but they charge per gigabyte for data going out to the internet, and usually for data moving between regions. Some traffic between availability zones is charged as well. Many services include a free monthly allowance of internet egress, and the price per gigabyte depends on region and volume, so check the pricing page for the services you use.

The important point is that egress is decided by architecture, not by a setting. A database in one region queried all day by an application in another region pays for every response. A backup copied nightly to another region pays for every byte. A web application that lets users download large files directly from storage pays for every download. These designs work perfectly and bill steadily. To find them, draw how the data moves, mark every arrow that crosses a region or leaves the provider, and attach to each the monthly volume and price. Putting a **content delivery network** in front of public content can reduce egress from the origin, because the network serves repeat requests from its own caches, though the network has its own price.

### Other quiet costs

A few more items hide in the bill. NAT gateways and load balancers are often billed for each gigabyte they process, as well as for each hour. Public IP addresses bill by the hour. Old snapshots and backups accumulate. Premium disks on idle machines keep billing. Each is small, and together they add up to a bill that nobody can explain. A NAT gateway is a good example. It lets machines in a private subnet reach the internet, which is useful, but every gigabyte that passes through it is charged in addition to the hourly fee, so a server that downloads updates or backups through it can generate a larger charge than expected. Reviewing which traffic uses it is a quick win.

### Finding them in the bill

Open cost analysis, from the previous module, and group by meter or service name. A line such as Bandwidth or Log Analytics data ingestion that rose without a matching rise in compute is a lead. Then ask which resource and which team caused it, using your tags. If the line is a log table, the Usage query below shows which source is responsible. If it is bandwidth, the resource-level view in cost analysis shows which resource sent the data, and the data-flow drawing shows why. Compare this month with last month to see when the change began, then check what was deployed around that date. A rise that starts on a specific day almost always has a specific cause, such as a new log setting or a new environment.

### In practice

- Northwind's team lists which tables are growing in the workspace using a Kusto query, as in the log analytics module. It sums the billable data over thirty days by table and shows the largest first:

```kusto
Usage
| where TimeGenerated > ago(30d)
| where IsBillable == true
| summarize GB = sum(Quantity) / 1000 by DataType
| sort by GB desc
```

- Set a **daily cap** or an alert on ingestion for non-production workspaces. A cap stops collection when it is reached, so do not use one on a security workspace, where lost logs matter.
- Compare the cost of keeping data in the hot tier with archiving it. Query archived data only when you need it, and remember that restoring it can take time and incur charges.
- For egress, make the data-flow drawing described above and review it with the application owner.

### Common mistakes

- Turning on every log category "just in case" and never reviewing the bill.
- Using the longest retention everywhere.
- Capping ingestion on a workspace used for security investigation.
- Placing a database and the application that queries it in different regions.
- Looking only at compute, then missing a bandwidth line larger than a VM.

### Key ideas

- Log ingestion is billed per gigabyte, and verbose sources can cost more than the machines they describe.
- Control logs at the source with lower log levels, filters, collection rules, cheaper tiers and per-table retention.
- Egress is charged for data leaving to the internet and usually between regions. Architecture decides how much you pay.
- Find these costs by grouping cost analysis by meter, then trace them to an owner.

### Key terms

- **Ingestion**: the volume of log data brought into a workspace.
- **Egress**: data leaving a cloud network, region or provider.
- **Commitment tier**: a lower per-gigabyte price in exchange for a daily volume commitment.
- **Daily cap**: a limit that stops ingestion after a set volume per day.
