# Module 8: Cloud Pricing and Billing Basics

The cloud charges for what you use, and that is both its best feature and its biggest risk. A server left running over a weekend, a disk nobody deleted or a large download can all show up on the bill. This module explains how cloud pricing works, the ways to pay less, how to estimate a cost before you build, and how to read the bill afterwards.

## Lesson 1: How cloud pricing works

Cloud providers charge by the unit: per second or hour of compute, per gigabyte of storage each month, per million requests, per gigabyte of data sent out. Your bill is the sum of many small meters.

{{visual:usage-to-bill}}

### Key ideas
- Most services have several **meters**. A virtual machine has a compute meter, but its disk, public IP address, backups and network traffic are billed separately.
- **Compute** is usually billed for the time a resource is running or allocated, at a rate set by its size.
- **Storage** is billed per gigabyte per month, and the rate depends on the type and tier (fast SSD costs more than archive storage) and on redundancy.
- **Data transfer** into the cloud is generally free. Data going out to the internet, or between regions, is charged. Providers include a small free allowance that can change, so check the current pricing page.
- Prices differ by **region** and by operating system. A Windows VM costs more than the same Linux VM because of the licence.
- Billing is **in arrears**: you use the service during the month, and the charge appears afterwards.
- Prices are public. Azure and AWS publish a price for every size, region and meter.

### In practice
- A small web server costs money in several places: the VM, its OS disk, a static public IP, a backup, and the outbound traffic from visitors.
- A stopped resource may still bill. In Azure, a VM shut down inside the operating system still holds its compute allocation and is still charged. Stopping it from the portal or with `az vm deallocate` releases the compute, but its disks still cost money.
- Deallocate a VM you are not using:

```bash
az vm deallocate --resource-group rg-shop-dev --name vm-shop-dev-weu-001
```

- In AWS, a stopped EC2 instance does not bill for compute, but its EBS volumes and Elastic IP addresses still do.

### Common mistakes
- Looking only at the VM price and forgetting disks, IP addresses, backups and traffic.
- Assuming "stopped" means "free".
- Choosing a region by price alone, without checking latency or legal rules.
- Treating a monthly estimate as exact. Real usage always differs.

### Key terms
- **Meter**: a single thing a service measures and charges for, such as hours or gigabytes.
- **Egress**: data leaving the cloud to the internet or another region, which is charged.
- **Deallocate**: release a VM's compute resources in Azure so compute charges stop.
- **In arrears**: charged after the service is used.

## Lesson 2: Pay-as-you-go, reservations and spot capacity

The default price is **pay-as-you-go**, but you can pay less by committing in advance or by accepting interruptions.

### Key ideas
- **Pay-as-you-go** (called **On-Demand** in AWS) has no commitment. You pay the full list rate and can stop at any time. It is best for short, unpredictable or new workloads.
- **Reservations** give a discount in return for a one-year or three-year commitment to a resource type, size and region. Azure has **Reservations** and AWS has **Reserved Instances**.
- **Savings plans** commit you to a steady amount of spend per hour, not to one size. They are more flexible than reservations. Azure has the **Azure savings plan for compute** and AWS has **Savings Plans**.
- **Spot** capacity uses spare provider capacity at a large discount, up to about 90% in both clouds, but the provider can take it back. **Azure Spot VMs** are evicted with about 30 seconds of notice. AWS **Spot Instances** give a two-minute warning.
- **Azure Hybrid Benefit** lets you use existing Windows Server or SQL Server licences with Software Assurance to cut the cost of those resources in Azure.
- A commitment is a bet. If you stop using the resource, you still pay.

### In practice
- A steady production database that runs all year is a good fit for a reservation or savings plan.
- A nightly batch job that can restart if it is interrupted is a good fit for spot capacity.
- A new project you may cancel next month should stay on pay-as-you-go.
- Use the cloud's own recommendations to find commitments worth making. Azure Advisor and AWS Cost Explorer both suggest them based on your real usage.

### Common mistakes
- Putting a critical, always-on service on spot capacity.
- Buying a three-year reservation for a workload that may be retired in six months.
- Committing before measuring, so the commitment does not match real use.
- Forgetting to apply a licence benefit you already own.

### Key terms
- **Pay-as-you-go**: paying list price for what you use, with no commitment.
- **Reservation**: a discount for committing to a specific resource for one or three years.
- **Savings plan**: a discount for committing to an hourly spend.
- **Spot capacity**: discounted spare capacity that can be reclaimed by the provider.
- **Eviction**: the provider taking back spot capacity.

## Lesson 3: Free tiers and trials

Both clouds let you try services without paying. These offers are useful for learning, but the rules change, so always read the current terms.

### Key ideas
- Azure's free account has included a starting credit that expires after a short period, a set of popular services free for 12 months, and a list of services that stay free up to a monthly limit.
- AWS has a Free Tier with trials, a time-limited free period for new accounts, and some always-free allowances. Its structure for new accounts changed in 2025, so check the AWS Free Tier page.
- Free allowances are **limits**. Go past a limit and you are billed at the normal rate.
- When a credit or trial ends, resources usually keep running. Some are disabled, and some start to cost money.
- A free account needs a payment card for identity checks in most cases.
- Set up a **budget alert** on a learning account on day one, so a surprise charge reaches you early.

### In practice
- Use a separate account or subscription for learning, so experiments never touch a work environment.
- Create small resources only, and delete the whole resource group when you finish:

```bash
az group delete --name rg-learning --yes --no-wait
```

- Put a calendar reminder at the end of the trial period to review and delete what is left.

### Common mistakes
- Assuming everything in a free account is free. Only listed services and sizes are.
- Starting a large VM or database "just to try" and leaving it running.
- Forgetting a trial ended and paying for resources that were never deleted.
- Not reading which Region or size the free allowance covers.

### Key terms
- **Free tier**: a set of free usage allowances offered by a provider.
- **Credit**: money applied to a bill, often with an expiry date.
- **Always-free service**: a service that stays free up to a monthly limit.
- **Budget alert**: a notification sent when spending reaches a set amount.

## Lesson 4: Using the pricing calculators

A **pricing calculator** estimates a monthly cost before you create anything. Making an estimate is part of the job, and managers will ask for one.

### Key ideas
- The **Azure Pricing Calculator** and the **AWS Pricing Calculator** are free web tools. You pick services, regions, sizes and usage, and they total the monthly price.
- The result is only as good as your inputs. Estimate hours per month, storage in gigabytes, and traffic as honestly as you can.
- Add every part of the design: compute, disks, backups, public IPs, load balancers, monitoring and outbound traffic.
- Compare options by changing one thing at a time, for example region, size, or pay-as-you-go against a one-year reservation.
- Save and share the estimate. Both tools can export it, and the assumptions matter as much as the total.
- Azure also publishes list prices through the free **Azure Retail Prices API**, which needs no sign-in.

### In practice
- A quote for a small web app may list one VM at 730 hours a month, a managed disk, a public IP, a backup, and 100 GB of outbound traffic. Write the assumptions next to each line.
- Look up a price from the command line:

```bash
curl -s --get "https://prices.azure.com/api/retail/prices" \
  --data-urlencode "\$filter=serviceName eq 'Virtual Machines' and armRegionName eq 'westeurope' and armSkuName eq 'Standard_D2s_v5'"
```

- Plan for growth. Ask what the cost will be if traffic doubles.

### Common mistakes
- Leaving out data transfer, backups or monitoring and then presenting a total that is too low.
- Using the wrong region or operating system in the estimate.
- Giving one number with no assumptions, so nobody can check it.
- Treating the estimate as a promise instead of a forecast.

### Key terms
- **Pricing calculator**: a tool that estimates the monthly cost of a design.
- **Assumption**: an input to an estimate, such as hours or gigabytes per month.
- **Retail Prices API**: Azure's public interface for list prices.
- **730 hours**: the usual number of hours in an average month used for always-on estimates.

## Lesson 5: Reading a cloud bill

A cloud bill lists charges by service, resource and day. Reading it quickly tells you where the money goes and when something changed.

### Key ideas
- In Azure, use **Cost Management + Billing**. **Cost analysis** lets you group and filter costs by service, resource group, location or tag. In AWS, use **Billing and Cost Management**, with **Cost Explorer** for charts.
- Group by **service** first to see the big items, then by **resource group** or **tag** to see who owns them. This is why tagging matters.
- Look at **daily** costs, not only the monthly total. A sudden step up shows the day something changed.
- **Budgets** send an alert when spending, or the forecast, reaches a threshold. Azure Cost Management and **AWS Budgets** both support them.
- Both clouds have **anomaly detection** that flags unusual spending.
- Costs can be amortized or actual. A reservation paid upfront shows as one large charge in actual cost and is spread across the term in amortized cost.
- Read-only access to billing is a separate permission. Many engineers cannot see costs until someone grants it.

### In practice
- A bill is higher than last month. Open Cost analysis, group by service, and find the one that grew. Group by resource to find the resource, then check its owner tag.
- Ask AWS for last month's cost by service:

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE
```

- Create a budget for each team or environment, with alerts at 50%, 80% and 100%.

### Common mistakes
- Looking at the total only, so a rising trend goes unnoticed.
- Having no budget alert until after the first large bill.
- Not tagging resources, so charges cannot be assigned to an owner.
- Forgetting that some cost tools lag by many hours and that Cost Explorer API requests have a small fee.

### Key terms
- **Cost analysis**: Azure's tool for exploring and grouping costs.
- **Cost Explorer**: AWS's tool for charts and queries of cost and usage.
- **Budget**: a spending limit that sends an alert when it is approached.
- **Anomaly detection**: automatic flagging of unusual cost changes.
- **Amortized cost**: a prepaid cost spread across the period it covers.
