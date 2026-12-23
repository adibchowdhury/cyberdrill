# Module 8: Cloud Pricing and Billing Basics

The cloud charges for what you use, and that is both its best feature and its biggest risk. A server left running over a weekend, a disk nobody deleted or a large download can all show up on the bill. This module explains how cloud pricing works, the ways to pay less, how to estimate a cost before you build, and how to read the bill afterwards. Prices and free offers change often, so the lessons teach how the pricing works and send you to the provider's pricing page for current numbers.

## Lesson 1: How cloud pricing works

Imagine you create one small web server for a shop called Northwind. You expect one charge, "a server". A month later the bill lists a dozen lines: compute, a disk, an IP address, backup storage, network traffic. Nothing is wrong. Cloud pricing works by measuring many separate things and charging for each. By the end of this lesson you should be able to name what a simple resource costs money for, predict which of those charges continue when it is switched off, and explain why the same resource costs different amounts in different places.

### Meters: the unit of charging

A cloud provider does not sell you "a server". It sells units of specific things and counts how many you use. Each thing it counts is called a **meter**. A meter has a unit, such as an hour, a gigabyte per month, a million requests or a gigabyte transferred, and a price per unit. Your bill is the sum, over the month, of every meter multiplied by its price.

Take the Northwind web server in Azure. The virtual machine itself has a compute meter, charged for each hour or second it is running at a rate set by its size. Its operating system disk is a separate resource with its own meter: gigabytes of storage per month, at a rate set by the disk type. A public IP address, so that visitors can reach the site, has a meter too. If you turn on backup, the stored backup copies are billed by the gigabyte. And when the site sends pages and images to visitors, the data leaving the cloud is billed by the gigabyte.

Follow the diagram from left to right. Each resource produces usage, usage is measured by meters, and the meters add up to the figure on the bill.

{{visual:usage-to-bill}}

The practical lesson is that the price of a resource on a pricing page is rarely its whole cost. When someone asks "how much is a VM?", the honest answer is "the VM, plus the things that come with it".

### What drives the price of compute and storage

Compute is billed for the time a resource is running or reserved for you. Azure and AWS both bill most virtual machines by the second, with the rate fixed by the **size**: how many virtual CPUs and how much memory it has. A bigger size costs proportionally more for every hour, so choosing the right size is the main way to control compute cost.

Storage is billed for the space you reserve or fill, per gigabyte per month. The rate depends on the type. A fast solid-state disk costs more than a slow one, and an archive tier meant for data you almost never read costs far less per gigabyte, but charges you to get the data back out. Redundancy matters too. Keeping extra copies of your data in more than one place makes it safer and costs more.

Two further factors change the price of the same resource. The first is the **region**. Running a server in one region can cost noticeably more than in another because land, power and demand differ. Module 4 covered regions; here the point is that region is also a cost decision, though it should never be chosen on price alone, because distance from your users and legal rules about where data may be stored come first. The second is the operating system. A Windows VM costs more than an otherwise identical Linux VM because the price includes the Windows licence.

### Data transfer: in is free, out is not

Data sent into the cloud, such as uploading files, is generally free. Data sent out of the cloud to the internet is charged per gigabyte, and so is data moved between regions. This is called **egress**. Providers usually include a small free monthly allowance of outbound data, but the amount changes, so check the current pricing page rather than relying on a number you remember.

Egress explains a surprising number of bills. A server that hosts large video files for the public can cost little to run and still produce a large bill, because every download is outbound data. It is also a reason to keep services that talk to each other heavily in the same region.

### When the charging starts and stops

Two timing rules matter. First, billing is **in arrears**: you use the service during the month and the charge arrives afterwards, so a mistake on the 3rd may not be visible to anyone until the invoice, unless you watch costs while it happens.

Second, a switched-off resource may still be charged, and the details differ between providers. In Azure, a VM can be shut down from inside its operating system and still show as stopped, but Azure keeps its compute capacity reserved for you, so the compute meter keeps running. Only a VM in the **deallocated** state, reached by stopping it from the portal or with `az vm deallocate`, releases its compute and stops that charge. Its disks and any static public IP address are still billed, because they still exist. In AWS, an EC2 instance in the stopped state stops its instance charge, while its EBS volumes keep billing, and public IPv4 addresses are charged whether or not the instance is running.

The rule to remember is that charging follows existence and reservation, not use. A resource costs money until it is deleted or released.

### In practice

- Northwind's test server is no longer needed overnight. An engineer lists the VMs with their power state, then deallocates the idle one:

```bash
az vm list --resource-group rg-shop-dev --show-details \
  --query "[].{name:name, power:powerState}" --output table
az vm deallocate --resource-group rg-shop-dev --name vm-shop-dev-weu-001
```

- The first command prints a table of names and states. `VM running` means compute is billing, and `VM deallocated` means it is not. After the second command, the VM moves to `VM deallocated`. Its disk and public IP still appear on the bill, so a VM that will never be used again should be deleted, not only deallocated.
- Estimating the cost of any design starts by listing every resource and asking what meters each one has. The VM alone is the smallest part of the list.

### Common mistakes

- Looking only at the VM price and forgetting disks, IP addresses, backups and traffic.
- Assuming "stopped" means "free". Shutting a VM down inside its operating system in Azure does not stop compute billing.
- Choosing a region by price alone, without checking latency or legal rules.
- Treating a monthly estimate as exact. Real usage always differs.

### Key ideas

- Providers charge per meter, so a resource's real cost is the sum of several meters.
- Compute is charged by size and time, storage by gigabytes per month, and outbound data by gigabytes sent.
- Region and operating system change the price of the same size.
- Billing is in arrears, and charging follows existence: a stopped but not deallocated Azure VM, or any remaining disk and IP address, still costs money.

### Key terms

- **Meter**: a single thing a service measures and charges for, such as hours or gigabytes.
- **Size**: the amount of CPU and memory a VM has, which sets its hourly rate.
- **Egress**: data leaving the cloud to the internet or another region, which is charged.
- **Deallocate**: release a VM's compute resources in Azure so compute charges stop.
- **In arrears**: charged after the service is used.

## Lesson 2: Pay-as-you-go, reservations and spot capacity

Suppose Northwind's shop is a success. Its database server now runs all day, every day, and will for years. Paying the full list price by the hour for something you know you will use for three years is like renting a hotel room by the night for a decade. Providers offer cheaper ways to pay if you give something in return: a commitment, or flexibility. This lesson explains the three main pricing models, what each costs you in exchange for a discount, and how to match a workload to the right one.

### Pay-as-you-go: no commitment, full price

**Pay-as-you-go** is the default. In AWS it is called **On-Demand**. You create resources, pay the published rate for the time they exist, and can stop or delete them at any time. There is no contract and no penalty.

The price of that freedom is the highest rate. It is the right choice when you do not yet know how much you will use: a new project, a short experiment, a workload that changes week to week, or anything that might be cancelled. Every other model in this lesson asks you to predict the future, and while you cannot predict, pay-as-you-go is the safe option.

### Reservations and savings plans: pay less for a promise

A **reservation** is a promise to use a specific resource for one or three years, in return for a lower rate. In Azure, an **Azure Reservation** for virtual machines names a VM size and a region. In AWS the equivalent is **Reserved Instances**. Nothing physical is set aside; the discount is applied automatically to matching usage on your bill. If your Northwind database server matches the reservation, its hourly price drops. If you have no matching usage in an hour, you still pay for the reservation.

That last point is the risk. A commitment is a bet that you will keep using what you promised. If you retire the server after four months of a one-year reservation, you are still charged for the rest.

A **savings plan** is a more flexible form of commitment. Instead of promising one VM size in one region, you promise to spend a fixed amount per hour, for example 10 US dollars an hour of compute, for one or three years. Usage up to that amount is billed at a discounted rate, and anything above it is billed at pay-as-you-go. Azure offers the **Azure savings plan for compute**, and AWS offers **Savings Plans**. Because the commitment is a spend and not a machine, you can change sizes or move workloads and the discount still applies, within the rules of the plan. The discount is usually a little smaller than a reservation for the same workload, and that is the price of flexibility.

Both models reward steady, predictable use. They are a poor fit for anything you may switch off.

### Spot: cheap capacity that can be taken back

Providers keep spare servers so that customers can always get capacity. **Spot** pricing lets you use that unused capacity at a large discount. AWS advertises savings of up to 90 per cent against On-Demand prices, and Azure does not promise a figure, because spot prices vary by size, region and time. The catch is that the provider can take the capacity back when it needs it. This is called **eviction**. Azure **Spot virtual machines** can be evicted with about 30 seconds of warning. AWS **Spot Instances** give a two-minute warning.

Spot suits work that can be interrupted and restarted without harm: a nightly job that processes files, rendering, testing, or one of many identical workers where losing one does not matter. It is wrong for anything that must stay up, such as a customer-facing website or a single database, because an eviction would take it offline with almost no notice.

### Using licences you already own

For Windows and SQL Server there is a further saving. A Windows VM price includes a licence. **Azure Hybrid Benefit** lets a company that already owns Windows Server or SQL Server licences with Software Assurance, or the equivalent subscriptions, use them in Azure and stop paying for the licence part again in the VM rate. It is a discount for something you already have, so a team that forgets to apply it pays twice. The licence terms are strict, so the person who manages licensing should confirm eligibility.

### Choosing between them

The choice comes down to two questions. How certain are you that the workload will still be running in a year, and what happens if it is interrupted? A workload you are sure about can take a commitment. A workload that can be restarted at any moment can take spot capacity. One that is uncertain and must not stop stays on pay-as-you-go, and that is fine, because the premium is the price of keeping your options open. Many companies end up with a mix: a base of steady workloads covered by commitments, and everything else at the full rate.

| Workload | Model | Why |
| --- | --- | --- |
| New project that might be cancelled | Pay-as-you-go | No commitment to waste |
| Database running all year at a known size | Reservation | Same resource, long term, biggest discount |
| Always-on services whose sizes change | Savings plan | Discount follows the spend |
| Restartable nightly batch job | Spot | Cheap, and interruption is harmless |

Measure first and commit second. Both clouds analyse your real usage and recommend commitments: Azure Advisor, and in AWS the Cost Explorer recommendations. These suggestions are based on what you have actually run, which is better than a guess.

### In practice

- A manager asks why the bill is high even though the production database is "just running". You open the cost view and find that it has been billed at pay-as-you-go for eight months. A one-year reservation would have saved money on a resource that was never going away.
- Before approving a three-year commitment, check the workload's lifespan. If the application is due to be replaced in a year, a one-year commitment, or none, is the safer choice.
- A batch job built to use spot capacity must save its progress regularly, so that after an eviction a new VM can continue where it left off.

### Common mistakes

- Putting a critical, always-on service on spot capacity.
- Buying a three-year reservation for a workload that may be retired in six months.
- Committing before measuring, so the commitment does not match real use.
- Forgetting to apply a licence benefit the company already owns.

### Key ideas

- Pay-as-you-go has the highest rate and the most freedom.
- Reservations and savings plans trade a one- or three-year commitment for a discount. You pay whether or not you use what you promised.
- Spot capacity is very cheap but can be evicted at short notice, so it fits only interruptible work.
- Hybrid Benefit reduces the licence part of the price for licences you already own.
- Measure real usage before committing.

### Key terms

- **Pay-as-you-go**: paying list price for what you use, with no commitment. AWS calls it On-Demand.
- **Reservation**: a discount for committing to a specific resource for one or three years.
- **Savings plan**: a discount for committing to an hourly spend, not to a specific resource.
- **Spot capacity**: discounted spare capacity that can be reclaimed by the provider.
- **Eviction**: the provider taking back spot capacity.

## Lesson 3: Free tiers and trials

A new learner's biggest fear is a surprise bill, and the way to learn cloud without one is to understand what "free" actually means. Both providers offer free ways to start, but each offer has limits, and the rules change over time. This lesson explains the kinds of free offer, the three ways free accounts turn into charges, and the habits that keep a learning account safe.

### Three kinds of free

Providers offer three different things under the word "free", and mixing them up is how people get charged.

A **credit** is money applied to your bill that you can spend on almost anything, but only for a limited time. A new Azure free account has included a credit of 200 US dollars, usable for the first 30 days. When the time runs out, or the credit is used, any resource still running is no longer covered.

A **time-limited free service** is a list of specific services, in specific sizes, that are free for a period after sign-up. Azure has offered a set of popular services free for 12 months. The list names three small burstable VM sizes (B1S, B2pts v2 and B2ats v2) that are free for up to 750 hours a month in total, and a larger size is not covered at all.

An **always-free service** stays free up to a monthly limit, for as long as you keep the account. A certain number of function executions per month is a typical example. These have limits too.

AWS has its own structure. It has offered trials, 12-month allowances and always-free services, and in 2025 it changed how accounts created after mid-July work, introducing a credit-based free plan for new accounts. On the Free plan you get $100 in credit at sign-up and can earn up to $100 more by trying services, and the account closes by itself after six months or when the credits run out, whichever comes first, unless you upgrade to a Paid plan. Because the details have changed recently, read the current AWS Free Tier page before you rely on any detail.

### Free allowances are limits, not promises

Every free allowance is a limit. Run a free-tier VM for a month and the hours are covered. Run a second VM, choose a size that is not in the offer, or store more data than the allowance, and the extra is billed at the normal rate from the first hour. Nothing stops you from going over. The portal will not refuse to create a resource because it is outside the free list, and it often does not warn you.

### What happens when a trial ends

When an Azure credit expires or runs out, resources do not simply vanish. Some offers disable paid resources until you upgrade, and the AWS Free plan closes the account. Others keep them running and start charging your card. Which happens depends on the offer and the account type, so you cannot assume that everything stops. You are responsible for knowing what is running and deleting what you no longer need before the trial ends.

Free accounts usually need a payment card to prove who you are and to allow billing if you exceed the free limits. That is why a budget matters.

### A safe way to learn

A learning account is safe when three things are true: you can see what you are spending, you are told before it grows, and you can remove everything in one step. A few habits give you all three.

Each habit is one numbered step below.

1. **Set a budget alert on day one.** A budget is a spending limit that sends an email when your spend, or your forecast, reaches a threshold. A budget of a few currency units, with alerts at 50 and 100 per cent, tells you early. It only notifies; it does not stop spending in a standard budget.
2. **Use a separate account or subscription for learning.** Experiments then never touch a work environment, and the costs are easy to see.
3. **Keep everything in one resource group per experiment.** Module 7 explained that deleting a resource group deletes everything inside it, which makes clean-up one command.
4. **Create small resources only**, and prefer ones the free offer lists.
5. **Write down when the trial ends** and review what is left a few days earlier.

None of these needs special skill, and together they turn a learning account from a risk into a safe place to make mistakes. A mistake you can delete in one command costs nothing, which is exactly the freedom the cloud is supposed to give you.

### How a free account turns into a bill

It helps to picture how a surprise charge happens, because it nearly always follows the same path. You follow a tutorial and create a VM, a database and a public IP address, and everything is inside the free allowance. You close the browser tab, thinking the lab is finished. Nothing in the portal marks the lab as finished, so the VM keeps running. Three weeks later the credit runs out, or the free hours for the month are used up, and the same untouched resources begin to be billed at the normal rate. Nobody did anything wrong that day. The mistake was weeks earlier, when the lab ended without being cleaned up.

Two details make this worse. A resource outside the free list, such as a larger VM size or a premium disk, is billed from its first hour, even while the rest of the account is free. And a credit is often shared across everything in the subscription, so one forgotten large resource can use the whole credit in days instead of weeks.

The defence is a routine, not a feature. End every lab by deleting its resource group, and open the cost view once a week while the account is new. Both take under a minute, and they catch the problem at the point where it costs a few pence instead of a few hundred.

### In practice

- You finish a lab that created a VM, a disk, a public IP and a network. Everything is inside the resource group `rg-learning`. Deleting the group removes it all, so nothing lingers on the bill:

```bash
az group delete --name rg-learning --yes --no-wait
```

- `--yes` skips the confirmation question, and `--no-wait` returns immediately while Azure deletes in the background. Check later that the group is gone with `az group exists --name rg-learning`, which prints `false` when it is deleted.
- Anyone who has used the account for a month should open the cost view and confirm it reads zero before the trial ends.

### Common mistakes

- Assuming everything in a free account is free. Only the listed services and sizes are.
- Starting a large VM or database "just to try" and leaving it running.
- Forgetting a trial ended and paying for resources that were never deleted.
- Not reading which region or size the free allowance covers.

### Key ideas

- Credits, time-limited free services and always-free services are different offers with different limits.
- Going over any free limit is billed at the normal rate, with no warning by default.
- A trial ending does not always delete your resources: it depends on the offer, so find out before it ends.
- A budget alert, a separate learning subscription and one resource group per experiment keep learning cheap.

### Key terms

- **Free tier**: a set of free usage allowances offered by a provider.
- **Credit**: money applied to a bill, usually with an expiry date.
- **Always-free service**: a service that stays free up to a monthly limit.
- **Budget alert**: a notification sent when spending reaches a set amount.

## Lesson 4: Using the pricing calculators

Before Northwind builds anything, the finance manager asks one question: what will this cost each month? You cannot answer by creating the resources and waiting for a bill. A **pricing calculator** estimates the cost of a design before it exists. This lesson explains how to build an estimate that someone else can trust, because the useful part of an estimate is not the total but the assumptions behind it.

### What a calculator does

Both providers publish a free web calculator: the **Azure Pricing Calculator** and the **AWS Pricing Calculator**. You add services to a list, choose the region, size and options for each, enter how much you expect to use, and the tool multiplies your usage by the published meter prices and gives a monthly total. It does not look at your real account and it does not create anything. It only does arithmetic on the numbers you give it.

That means the result is exactly as good as your inputs. A calculator given wrong hours or traffic produces a confident, wrong answer.

### Building an estimate step by step

Use the same method every time, because an estimate built by a method can be reviewed and repeated by someone else. Each step answers a question the reviewer will ask, so doing them in order means you can answer before being asked.

1. **List every resource in the design.** Start from a diagram. For Northwind's shop: one VM, one managed disk, a public IP address, backup of the VM, and the data leaving the site.
2. **For each, pick the exact region, size, operating system and tier.** The wrong region or Windows instead of Linux changes the price.
3. **Enter usage honestly.** An always-on server runs about **730 hours** a month, which is 8,760 hours in a year divided by 12. A server that runs only on working days needs fewer. Enter storage in gigabytes and traffic in gigabytes of outbound data.
4. **Decide the pricing model**: pay-as-you-go, or a one- or three-year commitment from lesson 2.
5. **Write the assumptions** beside every line: "one VM, 730 hours, Linux, West Europe, 100 GB outbound a month".

The fifth step is the one people skip, and it is the one that makes the estimate usable. When the real bill differs, the written assumptions show which input was wrong: the hours, the size or the traffic. Without them you can only say the estimate was off.

An estimate for the shop might come to a few hundred currency units a month. The number matters less than the sentence beside it saying how it was reached.

### A worked example

Here is the shop estimate with illustrative numbers. The prices below are made up to show the arithmetic, so always take real prices from the calculator.

| Line | Assumption | Illustrative monthly cost |
| --- | --- | --- |
| VM, Linux, 2 vCPU | 730 hours at 0.10 per hour | 73.00 |
| OS disk, 128 GB SSD | 1 disk, charged per month | 10.00 |
| Public IP address | 730 hours at 0.005 per hour | 3.65 |
| Backup | 128 GB protected, plus stored copies | 6.00 |
| Outbound data | 300 GB at 0.08 per GB, after the free allowance | 24.00 |

Adding the lines gives about 116.65 a month, and the VM is only around 60 per cent of it. If someone had quoted the VM alone, the real bill would have been about 60 per cent higher than the quote. Notice also that every row states its quantity, so a reviewer can disagree with a single assumption, such as the traffic, without rejecting the whole estimate.

### Comparing options

The calculator is most useful for comparison. Change one thing at a time and watch the total move. Switch the region and see the difference. Swap pay-as-you-go for a one-year reservation and see the saving. Double the traffic and see which line grows. Changing two things at once tells you nothing about which one caused the difference.

Doing this once for each option gives the decision-makers something real to choose between, instead of a guess. A one-year reservation of the VM in the example would reduce the largest line, and you can show by how much, then let the business decide whether it is worth the commitment. Always add the supporting costs that are easy to forget: backups, monitoring and log storage, load balancers, public IP addresses and outbound traffic. Leaving them out is the most common reason an estimate is lower than the real bill.

### Sharing and reading prices from code

Both tools can save an estimate and share it with a link or export it to a spreadsheet, so the assumptions can be reviewed. Treat an estimate as a forecast, not a quote or a promise. Real usage will differ, and prices change.

Azure also publishes its list prices through the **Azure Retail Prices API**. It is a public web address that returns prices as JSON and needs no sign-in, which is useful when you want to look up many prices or build a script. You filter the results with an OData expression, such as a service name, region and VM size. Each response holds at most 1,000 records and ends with a link to the next page, and the filter values are case sensitive, so `Virtual Machines` works but `virtual machines` does not. The API gives retail list prices, not what your own agreement may charge.

Remember what a calculator leaves out. It usually does not know about discounts your company has negotiated, taxes, a paid support plan, or the free allowances your subscription may have, and it cannot predict mistakes such as a forgotten test server. Say so when you present the number: it is a list-price estimate of the design as drawn, and the real invoice will move around it.

### In practice

- You build an estimate and a manager asks, "What if we get twice the visitors?" You open the saved estimate, double the outbound traffic, and see that only the egress line changes. The assumptions let you answer in a minute.
- You look up the list price of one VM size in West Europe from the command line:

```bash
curl -s --get "https://prices.azure.com/api/retail/prices" \
  --data-urlencode "\$filter=serviceName eq 'Virtual Machines' and armRegionName eq 'westeurope' and armSkuName eq 'Standard_D2s_v5'"
```

- `curl` sends a web request, `-s` hides progress output, and `--get` with `--data-urlencode` puts the filter in the address safely. The answer is JSON with an `Items` list. Each item has fields such as `retailPrice`, `unitOfMeasure` and `meterName`, and the list can include Windows, Linux and Spot prices for the same size, so read the meter name before using a number.

### Common mistakes

- Leaving out data transfer, backups or monitoring and presenting a total that is too low.
- Using the wrong region or operating system in the estimate.
- Giving one number with no assumptions, so nobody can check it.
- Treating the estimate as a promise instead of a forecast.

### Key ideas

- A calculator multiplies your usage by published prices, so it is only as accurate as your inputs.
- Build the estimate from a list of every resource, with exact region, size, usage and pricing model.
- Always-on usage is about 730 hours a month.
- Compare options by changing one thing at a time.
- The Retail Prices API gives Azure list prices as JSON, with no sign-in.

### Key terms

- **Pricing calculator**: a tool that estimates the monthly cost of a design.
- **Assumption**: an input to an estimate, such as hours or gigabytes per month.
- **Retail Prices API**: Azure's public interface for list prices.
- **730 hours**: the usual number of hours in an average month, used for always-on estimates.

## Lesson 5: Reading a cloud bill

The estimate said 300. The bill says 520. Someone has to find out why, and "the cloud costs more than we thought" is not an answer. A cloud bill is detailed enough to show you exactly which resource caused each charge on each day, if you know how to ask. This lesson teaches how to move from the total down to the cause, and how to set up alerts so you hear about changes before the invoice.

### Where cost data lives

Each provider has a cost area in its portal. In Azure it is **Cost Management + Billing**, and its main tool is **Cost analysis**, a chart you can group and filter. In AWS it is **Billing and Cost Management**, with **Cost Explorer** for charts and queries. Both show the same underlying facts: every charge, with the service, resource, region, date and tags attached.

Before you can investigate anything you need to be allowed to see it. Seeing cost data is a separate permission from managing resources. A capable engineer may open the portal and find the cost pages empty or denied, because someone must grant billing access. Module 9 will cover permissions in detail; here, remember that this is a normal reason you cannot see costs.

### Finding the cause: from the big picture to the resource

Work from the general to the specific.

The steps below follow the order a person would naturally narrow a problem down, and each one removes most of the possibilities left.

1. **Look at the total over time first.** Set the chart to daily. A monthly total hides when something changed, but a daily chart shows a step on the day a new resource appeared or a sudden spike when something misbehaved.
2. **Group by service.** This shows which kind of thing costs the most: virtual machines, storage, network traffic. The service that grew is your lead.
3. **Group or filter by resource group, then by resource.** This finds the exact item, for example one VM among fifty, and tells you which team's work to look at.
4. **Group by tag.** If resources were tagged with an owner or a project, as module 7 taught, you can name the team that owns the charge. If they were not, you can find the cost and nobody to ask. This is the main reason tagging is a cost tool and not only tidiness. In AWS, a tag must also be activated as a cost allocation tag before it appears in cost data, and activation can take up to 24 hours to show. In Azure, a tag must be on the resource itself, and it applies to cost data only from the time it is added, not to earlier charges.

Each grouping answers a different question: when, what kind, which one and whose. Resist jumping straight to the biggest resource, because the biggest item is often expected, and the cause is the item that changed.

In the Northwind example, the grouped chart shows a jump on the 12th, the service is Virtual Machines, and the resource is a large VM tagged `owner = data-team`. One message to that team and you have the explanation.

### A worked investigation

Here is the same method on a concrete case. Northwind expected about 300 and was billed 520. The daily chart for the month is flat at roughly 10 a day until the 12th, then steps up to about 27 a day and stays there. Something started on the 12th and never stopped, which is different from a spike, where a cost appears and disappears. Grouping by service shows that Virtual Machines accounts for nearly all of the increase, and grouping by resource shows a single large VM that did not exist before the 12th. Its tags say it was created by the data team for a test. Nobody deleted it. You contact the team, confirm that the test finished, and delete the VM. The step on the chart ends, and the same chart will show the cost returning to normal the following day, which is your proof that the fix worked.

The method found the cause in four clicks because the chart was daily, the resource carried an owner tag, and someone looked within the month. If any of the three had been missing, the cause would still have been found, but later and at a higher cost.

### Actual and amortized cost

Not every cost number means the same thing, and mixing them up causes false alarms. A reservation can be paid up front. In **actual cost** the whole payment appears as one large charge on the day it was made, which makes a single day look alarming. **Amortized cost** spreads the payment across the term it covers, so each day carries its share, which is a fairer picture of what a workload costs. Use amortized for comparing teams and months, and actual to reconcile against the invoice. When two people quote different totals for the same month, the first question to ask is which of the two they are reading.

### Budgets and anomaly alerts

Looking at the chart only helps if someone looks. A **budget** is a limit you set for a scope, such as a subscription, a resource group or a tag, with alerts when spending, or your forecast of spending, reaches thresholds such as 50, 80 and 100 per cent. Azure budgets live in Cost Management, and AWS has **AWS Budgets**. A budget alert is a notification; by default it does not stop or delete anything.

Both providers also offer **anomaly detection**. It learns your normal spending pattern and flags a day that looks unusual, such as a sudden spike in outbound data, without you choosing a threshold. Use it alongside budgets: a budget catches slow growth past a limit, and anomaly detection catches a sudden change inside it.

Cost data is not instant. In Azure it is typically available within 8 to 24 hours, and up to 72 hours for pay-as-you-go subscriptions, so a charge you caused this morning may not show yet. Azure evaluates budgets against this data about once every 24 hours, so an alert is never immediate.

### In practice

- Last month's bill is higher than expected. You open Cost analysis for last month, set it to daily, group by service, and find the Virtual Machines line stepped up on the 12th. Grouping by resource finds `vm-data-batch-001`, and its `owner` tag names the data team. You ask them whether it should still be running.
- You ask AWS for last month's cost split by service:

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE
```

- `ce` is the Cost Explorer service. The end date is not included, so this covers all of November. `UnblendedCost` is the cost as charged, before any averaging across linked accounts. The result lists each service with an `Amount` and a `Unit`. Cost Explorer API requests carry a small per-request fee, so use a script sparingly and use the console for exploring.
- Create a budget for each team or environment, with alerts at 50, 80 and 100 per cent, and send them to a mailbox people read.

### Common mistakes

- Looking at the total only, so a rising trend goes unnoticed.
- Having no budget alert until after the first large bill.
- Not tagging resources, so charges cannot be assigned to an owner.
- Reading actual cost for a prepaid reservation and thinking one day's spend is a mistake.
- Expecting cost data to be instant.

### Key ideas

- Start from the daily total, then group by service, resource group, resource and tag until you find the cause.
- Tags turn a cost into a cost with an owner.
- Actual cost matches the invoice, and amortized cost spreads prepayments over their term.
- Budgets warn when spending approaches a limit, and anomaly detection warns about unusual changes. Neither stops spending by default.
- Billing access is a separate permission, and cost data lags.

### Key terms

- **Cost analysis**: Azure's tool for exploring and grouping costs.
- **Cost Explorer**: AWS's tool for charts and queries of cost and usage.
- **Budget**: a spending limit that sends an alert when it is approached.
- **Anomaly detection**: automatic flagging of unusual cost changes.
- **Amortized cost**: a prepaid cost spread across the period it covers.
