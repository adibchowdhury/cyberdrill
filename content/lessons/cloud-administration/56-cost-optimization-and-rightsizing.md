# Module 56: Cost Optimization and Rightsizing

Module 55 taught you to see and allocate cloud spend. This module is about reducing it without hurting the business. Compute is usually the largest line on a cloud bill, so it is where most savings are found. You will learn to find waste, rightsize virtual machines from measured data, commit to usage for a discount, use spare capacity for the right workloads, and make optimization a routine instead of a one-off clean-up.

## Lesson 1: Finding waste

**Waste** is spend that buys nothing useful: resources nobody uses, or capacity far above what the workload needs. Finding it starts with data, not guesses.

### Key ideas
- Common sources of waste are **idle resources** (a virtual machine at 1% CPU for weeks), **orphaned resources** (unattached managed disks, unused public IP addresses, old snapshots, empty load balancers), and **non-production environments running around the clock** when people use them for ten hours a day.
- A stopped virtual machine in Azure can still cost money. A VM that is shut down from inside the operating system stays allocated and billed for compute. Only **stopping (deallocating)** it from the portal, CLI or PowerShell releases the compute charge. Its disks, and any static public IP, keep billing either way.
- Optimization follows an order: remove what is not needed, shrink what is oversized, schedule what is not needed all day, and only then commit to a discount for what remains. Committing first locks in waste.
- Decisions need **measured utilization** over a representative period (at least two weeks, a full month if the workload has monthly peaks), not a single day's reading.
- Tags and cost allocation from module 55 tell you who owns a resource, which is who you ask before deleting it.

### In practice
- List unattached managed disks in Azure (a disk whose state is `Unattached` is not used by any VM):

```bash
az disk list --query "[?diskState=='Unattached'].{name:name, rg:resourceGroup, sizeGb:diskSizeGb, sku:sku.name}" -o table
```

- List unassociated public IP addresses in Azure:

```bash
az network public-ip list --query "[?ipConfiguration==null].{name:name, rg:resourceGroup, sku:sku.name}" -o table
```

- The AWS equivalent for unattached EBS volumes:

```bash
aws ec2 describe-volumes --filters Name=status,Values=available \
  --query "Volumes[].{Id:VolumeId,SizeGb:Size,Type:VolumeType}" --output table
```

- Deallocate a development VM at the end of the day instead of just shutting it down:

```bash
az vm deallocate --resource-group rg-dev --name vm-dev-01
```

- Before deleting anything, snapshot it or tag it for deletion, tell the owner, and wait a set period. Deletion of a disk or snapshot cannot be undone.

### Common mistakes
- Judging a VM by one quiet afternoon of metrics.
- Shutting a VM down from inside the guest operating system and assuming billing stopped.
- Deleting "unused" resources without asking the owner, then breaking a monthly job.
- Buying commitments before cleaning up, so the waste is now prepaid.
- Ignoring small items. Many forgotten disks and IP addresses add up.

### Key terms
- **Idle resource**: a running resource with almost no useful load.
- **Orphaned resource**: a resource left behind when what used it was deleted, such as an unattached disk.
- **Deallocate**: stop an Azure VM so compute billing ends and the hardware is released.
- **Utilization**: how much of a resource's capacity is actually used, such as average and peak CPU.

## Lesson 2: Rightsizing VMs

**Rightsizing** means matching a resource's size to what the workload actually needs. Many VMs are oversized because someone picked a large size "to be safe" and nobody revisited it.

### Key ideas
- A VM size sets vCPUs, memory, disk and network limits, and the hourly price. Within a family, a smaller size costs less, so check the current price list for the saving.
- Look at **both average and peak** (for example the 95th percentile) for CPU and memory. A VM averaging 5% CPU with brief peaks to 40% is oversized; one averaging 5% with a nightly spike to 95% is not.
- **Memory** is the metric people forget. CPU metrics are available from the platform for every VM. Memory and disk-space metrics come from an agent in the guest (the Azure Monitor Agent, or the CloudWatch agent on AWS), so enable it before judging memory.
- **Azure Advisor** analyzes usage and recommends resizing or shutting down underused VMs, with an estimated saving. **AWS Compute Optimizer** does the same for EC2. Both are starting points, not orders: check the recommendation against the workload's real peaks and business calendar.
- Match the **family** as well as the size. General purpose, compute optimized, memory optimized and burstable families suit different workloads. A database that needs memory but little CPU may be cheaper on a memory-optimized size of fewer vCPUs than a general-purpose size with more.
- Resizing a VM usually needs a restart, so schedule it in a maintenance window, and test the change in a non-production environment first. Some target sizes are not available on the current hardware cluster, in which case the VM must be deallocated first.
- Prefer **scaling out and in automatically** over a permanently large VM for variable load.

### In practice
- See Azure Advisor's cost recommendations from the CLI:

```bash
az advisor recommendation list --category Cost -o table
```

- Check which sizes a VM can be resized to, then resize it:

```bash
az vm list-vm-resize-options --resource-group rg-app --name vm-app-01 -o table
az vm resize --resource-group rg-app --name vm-app-01 --size Standard_D2s_v5
```

- Pull a week of CPU data for a VM with Azure Monitor:

```bash
az monitor metrics list --resource <vm-resource-id> --metric "Percentage CPU" \
  --interval PT1H --aggregation Maximum Average --offset 7d -o table
```

- Record the old size, the new size, the metrics you based the change on, and a rollback step (resize back) in the change record.

### Common mistakes
- Following an Advisor recommendation without checking peaks or memory.
- Resizing production during business hours.
- Rightsizing based on CPU alone for a memory-bound application.
- Downsizing a VM that has a reservation, which can strand the commitment (see the next lesson).
- Never revisiting sizes. Workloads change, so rightsizing is recurring.

### Key terms
- **Rightsizing**: matching resource size to measured need.
- **VM family**: a group of sizes tuned for a purpose, such as general purpose or memory optimized.
- **Percentile (P95)**: the value that 95% of readings fall below, used to ignore rare spikes without ignoring regular peaks.
- **Azure Advisor**: Azure's recommendation service for cost, reliability, security, performance and operational excellence.

## Lesson 3: Reservations and savings plans

Pay-as-you-go prices are the most flexible and the most expensive. Providers offer a discount in return for a **commitment** to use a certain amount over one or three years.

### Key ideas
- **Azure Reservations** commit to a specific resource type, size family and region for one or three years in return for a discount against pay-as-you-go. They apply automatically to matching usage. Reservations exist for more than VMs, including Azure SQL, Cosmos DB and storage.
- **Azure savings plan for compute** commits to a fixed hourly spend (for example $5 an hour) for one or three years. It gives a smaller discount than a reservation but applies flexibly across VM sizes, regions and several compute services.
- **AWS** has equivalent options: **Reserved Instances** and **Savings Plans** (Compute Savings Plans and EC2 Instance Savings Plans), for one or three years.
- Discounts grow with the term and, depending on the provider, with paying upfront. Exact percentages vary by service, size, region and operating system, so use the provider's pricing calculator and the current price list. Do not quote a fixed percentage.
- **Azure Hybrid Benefit** lets you bring eligible Windows Server and SQL Server licenses (with Software Assurance or qualifying subscriptions) to Azure to cut the price, and it can combine with reservations. For a Windows-experienced team this is often a large saving. Check the licence terms before relying on it.
- Commit only to **steady-state** workloads that run most of the time. Do not commit for workloads that are spiky, being retired or migrating.
- Reservations are a billing discount, not a resource. They do not change a VM. If the matching usage disappears, you still pay.
- Azure Reservations can be exchanged or refunded in limited cases, with conditions that have changed over time, so read the current policy before buying.

### In practice
- Order for a commitment: clean up, rightsize, then commit to the baseline you are sure about, and leave the variable part on pay-as-you-go.
- Review recommendations in the Azure portal under Cost Management, "Reservations" and "Savings plans", and in AWS Cost Explorer under Savings Plans recommendations. They are based on past usage.
- Compare the options in a short table before proposing:

| Option | Flexibility | Typical fit |
|---|---|---|
| Pay-as-you-go | Highest | New, spiky or short-lived workloads |
| Savings plan | Medium | Steady compute that changes size or region |
| Reservation | Lowest | Steady, well-known VMs or databases |

- Track **utilization of the commitment**. A reservation used 60% of the time is wasting money.

### Common mistakes
- Reserving before rightsizing.
- Committing to three years for a system planned for retirement in one.
- Assuming a reservation can be moved to any resource. It matches specific attributes.
- Forgetting Azure Hybrid Benefit, which may save more than expected.
- Buying with no owner who tracks usage of the commitment.

### Key terms
- **Reservation**: a one- or three-year commitment to specific resources for a discount.
- **Savings plan**: a commitment to an hourly spend, applied flexibly.
- **Commitment utilization**: the share of a commitment actually used.
- **Azure Hybrid Benefit**: using existing eligible licenses to reduce Azure prices.

## Lesson 4: Spot capacity and when to use it

**Spot** capacity is unused provider capacity sold at a deep discount, with the catch that the provider can take it back.

### Key ideas
- **Azure Spot VMs** and **AWS Spot Instances** offer large discounts compared with pay-as-you-go, which vary by size, region and time. They are not guaranteed.
- When the provider needs the capacity back, the VM is **evicted**. In Azure, you receive a scheduled event roughly 30 seconds before eviction. On AWS, a two-minute interruption notice is given. There is no service level agreement for Spot availability.
- In Azure you can set a **maximum price** you will pay, or accept the current price up to the pay-as-you-go rate, and choose what eviction does: **deallocate** (keeps the disk, which still costs) or **delete**.
- Good fits are **fault-tolerant, interruptible, stateless** work: batch processing, rendering, continuous integration build agents, test environments, big data jobs, and extra nodes in a scaled-out cluster.
- Poor fits are anything that must stay up: domain controllers, production databases, single-instance web servers, or jobs that cannot resume after a stop.
- Design for eviction: save progress often (checkpointing), keep state in storage rather than on the VM, use a queue so work is retried, and mix Spot with regular nodes so the service survives losing all the Spot ones. Scale sets can combine both in one group.

### In practice
- Create an Azure Spot VM from the CLI:

```bash
az vm create --resource-group rg-batch --name vm-batch-01 \
  --image Ubuntu2204 --size Standard_D4s_v5 \
  --priority Spot --max-price -1 --eviction-policy Deallocate \
  --admin-username azureuser --generate-ssh-keys
```

- `--max-price -1` means "pay up to the normal on-demand price", so the VM is evicted for capacity reasons only, not price.
- In AWS, request Spot capacity through an Auto Scaling group with a mixed instances policy, or with the `--instance-market-options` setting on `aws ec2 run-instances`.
- Test eviction deliberately in a non-production environment to prove the job resumes.

### Common mistakes
- Putting a stateful or customer-facing system on Spot with no fallback.
- Keeping important data only on the Spot VM's local disk.
- Assuming the discount is fixed. It changes.
- Ignoring that a deallocated Spot VM's disks still cost money.
- Using Spot with no checkpointing, so every eviction restarts a long job from zero.

### Key terms
- **Spot capacity**: spare provider capacity sold at a discount and reclaimable at short notice.
- **Eviction**: the provider taking a Spot VM back.
- **Checkpointing**: saving progress regularly so a job can resume.
- **Interruptible workload**: work that tolerates being stopped.

## Lesson 5: Making optimization routine

One clean-up saves money for a month. A routine keeps it saved, because new waste appears every week.

### Key ideas
- Treat optimization as a **cycle**: measure, recommend, review with the owner, change, verify, repeat. Monthly is a sensible rhythm for most teams, with a lighter weekly look at anomalies.
- **Automate the easy parts**: auto-shutdown schedules for development VMs, scale-in rules, lifecycle policies that move old data to cheaper storage, and policy (module 49) that blocks oversized sizes in non-production subscriptions.
- **Budgets and alerts** (module 55) catch surprises between reviews. An anomaly alert on a sudden jump is often how forgotten resources are found.
- Give every saving an **owner** and a record: what changed, the estimated monthly saving, the risk, and how to roll back. Rank proposals by saving and risk, and start with the low-risk ones (deleting orphaned disks, auto-shutdown on dev machines) before touching production sizes.
- Report **realized** savings, compared with the bill afterwards, not just the estimate. Estimates from tools use list prices and can differ from what you pay.
- Optimization is not only cost. Never trade away reliability or security for a small saving. A smaller VM that falls over at the month-end peak costs more than it saves.

### In practice
- Turn on auto-shutdown for a development VM:

```bash
az vm auto-shutdown --resource-group rg-dev --name vm-dev-01 --time 1900
```

- Tag resources with an owner and an environment so reviews know who to ask:

```bash
az tag update --resource-id <resource-id> --operation merge --tags owner=web-team env=dev
```

- A one-page proposal for finance has: the current monthly compute cost, each proposed saving with its estimate and risk, the order of work, what was measured and over what period, and what is not being changed and why.
- After each change, check the next bill and the metrics, and note the result.

### Common mistakes
- Treating optimization as a one-off project.
- Reporting estimated savings as if they were achieved.
- Cutting production capacity first because it saves the most.
- Making changes without an owner's agreement or a rollback plan.
- Chasing tiny savings while the largest costs go unexamined.

### Key terms
- **Optimization cycle**: the repeating process of measuring, changing and verifying.
- **Realized saving**: a saving confirmed on the actual bill.
- **Auto-shutdown**: a schedule that stops a VM at a set time.
- **Anomaly alert**: a notification of unusual spend.
