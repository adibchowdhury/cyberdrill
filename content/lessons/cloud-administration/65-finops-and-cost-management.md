# Module 65: Cost Management and FinOps

Cloud spending is variable: every resource that is running, stored or transferring data adds to the bill, and any administrator with permission can create more of them. **FinOps** (cloud financial operations) is the habit of making that spending visible, owned and predictable. This module covers reading cost analysis in Azure Cost Management and AWS Cost Explorer, setting budgets and alerts, allocating costs with tags, showback and chargeback, and investigating a cost spike. It builds on the billing basics in module 8 and the tagging in module 7.

## Lesson 1: Reading cost analysis

Picture the monthly email from finance: "Our cloud bill is 40 percent higher than last month. Why?" Without the right tool and the right habits, the honest answer is a shrug. The bill is one number, but the money was spent by hundreds of resources, across several teams and many days. **Cost analysis** is the part of the cost tools where you slice that number by time, service, resource and tag to answer a plain question: where did the money go? By the end of this lesson you will be able to open the tool, choose a sensible view, and read what it tells you without being misled.

### Which tool, and where

Azure's tool is **Microsoft Cost Management**, found in the portal under Cost Management + Billing. AWS's is **Cost Explorer**, part of AWS Billing and Cost Management. Cost Explorer must be turned on once for an account, by opening it for the first time in the console, before it shows any data. After that the current month appears in about 24 hours and the rest of the history, up to the previous 13 months, takes a few days longer. Both tools read the same raw material, the usage records the provider produces as your resources run, and price them into charts and tables.

Throughout this lesson, picture a company with five Azure subscriptions: two for production, one for development, one for testing and one shared network subscription. The finance email concerns the whole company, so the first decision is where to look.

### Choosing the scope

Every cost view has a **scope**, which is the set of resources it covers. In Azure a scope can be a management group, a subscription or a resource group, and the scope also decides who may see it, because access follows the roles you assigned in module 11. A developer with rights on only the development subscription sees only that subscription's costs. In AWS, the management account of an organisation can see every member account, while a member account sees only itself.

The most common beginner error is reading a chart without noticing the scope. If you open cost analysis on one subscription, you might conclude that spending is flat, while the increase is in another subscription you did not select. Always check the scope shown at the top of the view before you draw any conclusions, and start wide, at the management group or management account, before narrowing down.

### The controls you will use every time

The two tools look different, but the controls are the same everywhere. A **date range** says which period to show. **Granularity** says whether each bar is a day or a month. **Group by** splits the total into parts: by service, resource group, location, linked account, or tag. **Filters** keep only the parts you care about, such as one service or one environment. With just these four controls you can answer most questions. "What did we spend on virtual machines in production last month, day by day?" is a date range, daily granularity, a group by resource group and a filter on service.

A good first pass is always the same. Show the current month with daily granularity, grouped by service. A flat chart with a steady staircase is normal. A sudden step up on one day tells you something changed that day, and a narrow spike that goes back down tells you something short-lived ran.

### Actual, amortised and forecast

Charts normally show **actual cost**: what was charged for usage so far. Both tools also draw a **forecast**, a prediction of where the month will end if spending continues as before. A forecast is useful because it warns you early, but it is only an extrapolation. A one-off cost early in the month can inflate it, and a planned shutdown at the end of the month will not be in it.

Azure can also show costs as **amortised**. When you pay for a reservation (module 66) you pay a large amount on one day, but the benefit covers a year or three. An actual-cost view shows one huge spike on the purchase day and nothing after, which misleads anyone comparing teams. The amortised view spreads the purchase across the months it covers, which is much closer to how people think about what a workload costs. Use amortised when comparing teams or months, and actual when matching the invoice.

### Why today's chart is wrong

Costs are not instant. Resources report usage to the billing system, which then prices it. In Azure, cost data for Enterprise Agreement and Microsoft Customer Agreement subscriptions is typically available within 8 to 24 hours, and pay-as-you-go subscriptions can take up to 72 hours. AWS Cost Explorer refreshes at least once every 24 hours. So the last day or two on the chart is incomplete, and a drop at the right-hand edge is almost always just data still arriving, not savings. Wait a day before you judge, and be careful about comparing a month that is still in progress with a finished one. Remember also that months differ in length: a 31-day month will cost about 10 percent more than a 28-day one for the same steady workload, which is not a problem to investigate.

### What the numbers can hide

Credits, discounts and taxes can change what you see depending on the view. Azure Cost Management shows estimated costs that do not factor in credits, so its figures can differ from the invoice. Taxes are also treated separately from usage. When a number looks surprising, check whether credits and tax are included in the view you are reading before you spend time on a theory. The same care applies to currency: a company billed in several currencies may see charts move because exchange rates moved, not because usage did. Note the currency shown whenever you quote a figure to someone else.

### In practice

- A good first pass is a daily chart for the current month, grouped by service. A jump on one day points to a specific change.
- Then group by resource group, and then by resource, to narrow it down. Download the data as CSV when you need to share it.
- Pull the same view from the AWS CLI. The command asks for monthly unblended cost, which is the plain price per usage, with one result per service:

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE
```

- The end date in the time period is exclusive, so `End=2026-12-01` covers all of November.

### Common mistakes

- Reading the chart before choosing the right scope and ending up looking at one subscription out of five.
- Judging by the current day, when cost data is still arriving.
- Comparing a 28-day month with a 31-day month without noticing.
- Looking only at the total and never grouping.
- Forgetting that credits and taxes can change what you see, depending on the view.

### Key ideas

- Azure uses Microsoft Cost Management and AWS uses Cost Explorer, which must be enabled once.
- Always check the scope; it controls what you see and who may see it.
- Date range, granularity, group by and filters answer most questions.
- Forecasts extrapolate; amortised cost spreads reservation prices over their term.
- Recent cost data is incomplete, so do not judge the last day or two.

### Key terms

- **Cost analysis**: slicing spend by time, service, resource and tag.
- **Scope**: the set of resources or accounts a cost view covers.
- **Granularity**: whether the chart shows daily or monthly totals.
- **Amortized cost**: a reservation's up-front price spread over its term.

## Lesson 2: Budgets and alerts

Cost analysis tells you what happened. A **budget** tells you, ahead of time, when spending is heading somewhere you did not intend. It is a spending limit set for a scope and a period, with alerts that fire as spending approaches it. For an administrator, the budget is the cheapest piece of insurance in the cloud: it takes ten minutes to set up and it can be the difference between noticing a mistake on day three or on the day the invoice arrives.

### What a budget is, and what it is not

Imagine a developer who, on a Friday, starts a large test cluster and forgets to stop it. Over the weekend it runs without anyone looking. If the team has a monthly budget of 5,000 dollars with an alert, an email arrives on Monday saying that 80 percent has already been spent, and somebody investigates. Without one, nobody notices until the next cost review.

The important fact to learn early is that, by default, a budget **does not stop spending**. It only warns. Many beginners believe that reaching the budget switches resources off, and are shocked when it does not. A budget is a smoke alarm, not a sprinkler. Both clouds can be set up to act when a threshold is crossed, but you have to build that deliberately, and you should think hard about what you are willing to switch off automatically.

### Building the budget

In Azure, a budget belongs to a scope (a subscription, a resource group or a management group) and a reset **period** of a month, a quarter or a year. A budget can have up to five alert thresholds and five email addresses. In AWS, **AWS Budgets** can track cost, but also usage, reservation coverage and Savings Plans coverage, which are useful once you buy commitments. Choose the amount from last month's actual spend plus any planned growth, rather than from a guess. A budget that is far too high never fires, and one that is far too low fires every month until everyone ignores it.

### Thresholds, actual and forecast

An alert **threshold** is a percentage of the budget at which a notification fires. A typical pattern is three of them, at 50, 80 and 100 percent. Each can be based on **actual** spend, which means money that has already been spent, or on **forecasted** spend, which means what the tool predicts you will have spent by the end of the period.

The forecast alert is the more useful of the two for prevention. An alert at 100 percent of actual spend tells you the money has gone. A forecast alert at 100 percent can fire in the second week of the month, when the pattern so far shows that you will reach the limit, giving you two weeks to act. A sensible set is actual alerts at 50 and 80 percent and a forecast alert at 100 percent.

### Where alerts go, and what they can do

Alerts normally go to email addresses. Both clouds can also call an automation. In Azure, a budget on a subscription or resource group scope can trigger an **action group** (module 48), which can send messages to a chat channel, open a ticket or start an automation. Action groups are not supported on a management group budget. In AWS, a budget can notify an SNS topic. AWS Budgets actions can go further and, once a threshold is crossed, attach a restrictive IAM or service control policy, or stop specific EC2 or RDS instances. In Azure you can run a runbook from an action group.

Be careful with automatic shutdown. Stopping a development virtual machine overnight is harmless, but stopping a production database because the month's budget was crossed on a busy day can be a disaster. Apply automatic actions to non-production scopes, and send humans an alert for production.

### Remember the delay

Because cost data lags (lesson 1), an alert can arrive hours after the threshold was actually crossed. A budget is a safety net, not a real-time brake. If you need to guard against runaway spending within minutes, for example from a function stuck in a loop, you need service-level controls such as quotas, limits on scaling and concurrency, in addition to the budget. Examples are a cap on the number of instances an autoscaling group may create, a limit on concurrent executions of a function, and Azure subscription quotas that stop anyone creating very large machines. These guard the first hour of a problem, while the budget guards the first week.

### Owners and testing

A budget needs an owner. An alert that goes to a shared mailbox nobody reads, or to a single person who is on leave, is the same as having no alert. Send alerts to a group address or a channel, and name who is responsible for responding. Test the recipients, because a mistyped address defeats the whole budget silently. Finally, review each budget when the workload grows, since a limit set in January for a small project is wrong by June.

### In practice

- Create a monthly AWS cost budget with an email alert at 80 percent of actual spend. The budget definition goes in `budget.json` and the notification in `notifications.json`:

```json
{
  "BudgetName": "monthly-sandbox",
  "BudgetLimit": { "Amount": "200", "Unit": "USD" },
  "TimeUnit": "MONTHLY",
  "BudgetType": "COST"
}
```

The notification file holds one alert: an email when actual spend goes above 80 percent of the budget. `ThresholdType` is `PERCENTAGE`, so the 80 means 80 percent of the 200 dollars, which is 160 dollars:

```json
[
  {
    "Notification": {
      "NotificationType": "ACTUAL",
      "ComparisonOperator": "GREATER_THAN",
      "Threshold": 80,
      "ThresholdType": "PERCENTAGE"
    },
    "Subscribers": [
      { "SubscriptionType": "EMAIL", "Address": "cloud-team@example.com" }
    ]
  }
]
```

```bash
aws budgets create-budget \
  --account-id 111122223333 \
  --budget file://budget.json \
  --notifications-with-subscribers file://notifications.json
```

- In the Azure portal, open Cost Management, choose Budgets, then Add, pick the scope, set the amount and reset period, and add alert conditions with recipient emails.
- Start with budgets at the subscription or account level, then add tighter ones for the teams or projects that overspend most often.
- Test the alert recipients. A mistyped address silently defeats the whole budget.

### Common mistakes

- Believing a budget will switch resources off.
- Alerting only at 100 percent of actual spend, when the money is already gone.
- Sending alerts to one person's mailbox, so nothing happens during leave.
- Setting a budget once and never updating it as the workload grows.
- Using one big budget for everything, so no team feels responsible.

### Key ideas

- A budget is a limit for a scope and period with alerts at percentage thresholds; by default it only warns.
- Forecast alerts warn before the money is spent; actual alerts report that it has been.
- Alerts can trigger action groups (Azure) or SNS topics and budget actions (AWS).
- Cost data lags, so a budget is a safety net and not a real-time brake.
- Every budget needs an owner, tested recipients and a regular review.

### Key terms

- **Budget**: a spending limit for a scope and period.
- **Threshold**: a percentage of the budget at which an alert fires.
- **Forecasted alert**: a warning based on predicted spend, not spend so far.
- **Budget action**: an automatic response to a threshold, such as applying a policy.

## Lesson 3: Allocating costs with tags

A cost report that says "virtual machines: 12,000 dollars" is true, but it helps nobody act. The next question is always whose are they? Cost tools can tell you what a resource cost, but only a label on the resource can tell you who owns it. That label is a **tag**, and a consistent tagging scheme is what turns a cloud bill from a single number into a set of bills for teams who can each do something about theirs.

### What a tag is

A tag is a name and value pair attached to a resource, such as `CostCenter = 1042` or `Owner = web-team`. Tags do not change how the resource works. They are metadata, and cost analysis can group and filter by them. Group by the `CostCenter` tag and the 12,000 dollars of virtual machines splits into 7,000 for cost centre 1042, 4,000 for 1050 and 1,000 for nobody, because those machines carry no tag.

Module 7 introduced tags as a way to organise resources. Here the same tags carry money. That is why a tag applied for convenience, such as a project nickname, is worth a second look: if finance will group by it, it needs a clear meaning and one owner who keeps it correct.

### Choosing the tags

Pick a small set that the whole organisation agrees on and can keep up. The usual ones are the owner (a team or a mailbox rather than a person), the cost centre, the environment (production, test or development) and the application. More tags are not better: each one is something people must remember to set and keep correct, and a scheme with fifteen tags is a scheme that is filled in badly.

Spelling matters. Azure tag names are not case-sensitive, but a team that writes `CostCentre`, `cost-center` and `CostCenter` will still produce three different groups in a report, since the spellings differ in more than case. Write the agreed names and allowed values in one place and use them everywhere.

### How the clouds differ

In AWS, a tag must be **activated** as a **cost allocation tag** in the Billing console before it appears in cost reports. A new tag key can take up to 24 hours to appear on the activation page, and an activation can take up to 24 hours to reach Cost Explorer and the exports. Activation works forwards: tags added later do not relabel costs from before the resource carried them. Many teams discover this when they first try to report on last quarter. From the management account or a standalone account you can request a **backfill**, which applies each tag key's current activation status to the previous 12 months. It makes the tag visible for months when the resources already carried it, but it cannot add a tag to usage from before the resource was tagged.

In Azure, the surprise is inheritance. Tags on a resource group are not copied to the resources inside it automatically, so a group tagged `CostCenter = 1042` can hold resources with no tag at all. A related trap is that some resource types do not support tags, and some usage lines, such as bandwidth, appear on the bill without a tag of their own. Expect a small untagged remainder even in a well-run organisation, and decide in advance how much is acceptable, for example under five percent. Cost Management has a **tag inheritance** setting that applies the tags of a subscription or resource group to the usage records of its resources, and Azure Policy can add missing tags or refuse to create untagged resources (module 57). Know which of the two your organisation relies on before you design reports.

### Costs that cannot be tagged

Some spending has no tag to give. Support plans, taxes and shared services such as a central hub network or a monitoring workspace serve many teams at once. These form a shared pool, and you split them by an agreed rule, which lesson 4 covers. What matters here is to measure how much is shared and keep it visible, instead of letting it hide inside "untagged". A tidy way to do this is to give shared resources their own agreed tag value, such as `CostCenter = shared-platform`, so the pool appears as a named line in every report. Resources that are shared but not tagged as such look like waste, and teams then waste time asking whose they are, instead of agreeing how to divide them.

### Completeness is the whole point

Tagging only pays off when it is nearly complete. If 40 percent of spend is untagged, a report grouped by cost centre cannot assign that share to anyone, and every team can fairly say the missing money is not theirs. Measure the **untagged share** each month and report it as a number everyone can see. Making it visible is usually enough to shrink it, and a policy that requires an owner or cost centre tag at creation is far easier than chasing tags afterwards.

### In practice

- Add or merge tags on an Azure resource from the CLI without wiping the existing ones. The `merge` operation adds the new tags and keeps the old ones:

```bash
az tag update \
  --resource-id /subscriptions/<subscription-id>/resourceGroups/rg-web/providers/Microsoft.Compute/virtualMachines/vm-web-01 \
  --operation merge \
  --tags CostCenter=1042 Environment=prod
```

- In AWS, tag an instance and then activate `CostCenter` under Cost allocation tags:

```bash
aws ec2 create-tags --resources i-0abc1234567890def \
  --tags Key=CostCenter,Value=1042
```

- Report the **untagged** share of spend each month. Making it visible usually shrinks it.
- Use a policy that requires an owner or cost center tag at creation, which is far easier than chasing tags afterwards.

### Common mistakes

- Tagging inconsistently: `CostCentre`, `cost-center` and `CostCenter` become three different groups.
- Forgetting to activate the tag in AWS and wondering why it is missing from reports.
- Expecting tags to appear on past costs from before the resource was tagged, even after a backfill.
- Putting personal names in tags that nobody will update when people move.
- Assuming a resource group's tags reach its resources.

### Key ideas

- A tag is a name and value pair; cost analysis can group and filter by it.
- Agree a small set: owner, cost centre, environment and application, spelled one way.
- AWS needs tags activated as cost allocation tags; a backfill reaches back 12 months but cannot tag usage from before the resource had the tag.
- Azure does not copy resource group tags to resources by default; use tag inheritance or policy.
- Some costs cannot be tagged; measure the untagged share and enforce tags at creation.

### Key terms

- **Tag**: a name and value pair attached to a resource.
- **Cost allocation tag**: an AWS tag activated so it appears in cost reports.
- **Tag inheritance**: applying a parent's tags to the cost records of its resources.
- **Shared cost**: spending that serves several teams and cannot be tagged to one.

## Lesson 4: Showback and chargeback

Once costs are tagged, the organisation faces a decision: what do we do with the numbers? A monthly total is information, but information only changes behaviour when it reaches the people who can act on it. Two models are in common use, **showback** and **chargeback**, and the difference between them is whether any money actually moves.

### Showback: show the cost, do not bill it

With **showback**, each team receives a report of the cloud costs it caused, but nothing is transferred between budgets. The central IT or finance team still pays the whole bill. The goal is awareness: the web team sees that its test environment cost more than its production one, and asks why. Showback costs little to start, creates useful conversations, and produces no arguments about money because no money is at stake yet. It also builds the habit you will need later: owners learn to read their own cost report, tags get corrected because someone finally sees the effect of a missing one, and finance learns which numbers can be trusted. Many organisations stay with showback for a year or more and are content, because the main goal of behaviour change is reached without the friction of internal billing.

### Chargeback: bill it to the team

With **chargeback**, the cost is actually billed to the team's own budget, usually through an internal transfer arranged with finance. A team that exceeds its budget now has a real problem, which gives it a strong reason to switch off waste and choose smaller sizes. The cost is that chargeback demands a lot of trust in the numbers. Every disputed charge becomes an argument, and every untagged resource becomes someone's fight about whose it is.

For this reason showback is the usual starting point. Chargeback needs three things in place first: tags that are accurate and nearly complete, an agreed way to split shared costs, and a finance process to move the money. A team that tries chargeback before the tags are reliable ends up debating the data instead of reducing spend.

### Splitting the shared costs

Some costs serve everyone: the central network, the monitoring workspace, the support plan. They cannot be tagged to one team, so you divide them by a rule. Common rules are an even split, a split in proportion to each team's direct spending, or a split by a usage measure such as the number of gigabytes of logs each team sends. None is perfect. The best rule is the one people understand and agree to, so write it down and agree it with finance and the team leads before the first report.

The tools support this directly. Azure Cost Management has **cost allocation rules** that redistribute shared costs between subscriptions, resource groups or tags (creating one needs an Enterprise Administrator account on an Enterprise Agreement, or a billing account owner on a Microsoft Customer Agreement). AWS offers **Cost Categories**, which group costs by account, tag or service into named categories for reporting, with rules that can also split charges.

### Getting the report to the right people

A report nobody reads changes nothing. Send a report to each team's lead on a schedule, in a form they can use in two minutes: the total, the change since last month, the top three services and the untagged remainder. Azure can email scheduled exports and saved views, and AWS Cost Explorer reports and the Cost and Usage Report can be exported to storage for analysis. Keep a copy of what was sent, so that later questions can be answered from the same numbers.

### Where it fits in FinOps

FinOps describes a cycle of **inform** (see the costs), **optimise** (reduce waste and commit to discounts) and **operate** (make it routine). Showback sits in the first stage: you cannot optimise what nobody can see. Presented as information, not blame, it is usually welcomed. Presented as an accusation, it makes teams hide their spending. The practical consequence for you as an administrator is to word reports carefully. Say "your test environment cost 3,100 dollars, 40 percent more than last month" and ask what changed, rather than "your team overspent". The aim is that owners start asking you for the report, which is the clearest sign that the practice has taken hold.

### A worked month

Take a company with three teams. In October the finance analyst tags 85 percent of spend, splits the shared network cost in proportion to direct spend, and sends each lead a one-page report. The data team sees its costs rose 30 percent because of a cluster that ran all weekend. The web team sees its figure fell. Nobody was billed, but the data team's lead schedules the cluster to stop at night, and the report the next month shows the effect. That is showback working as intended: the numbers reached the owner, who acted.

### In practice

- Build one monthly report per team: total cost, the change from last month, the top three services and the untagged remainder.
- Pull cost grouped by the cost-centre tag, which is the number each team's report needs (both clouds can also export cost data to storage on a schedule):

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=TAG,Key=CostCenter
```

- Agree the shared-cost rule in writing with finance and the team leads before the first report goes out.

### Common mistakes

- Starting chargeback before the tags are reliable, then arguing about every number.
- Hiding the reports from the teams that can actually change the spending.
- Splitting shared costs in a way nobody understands.
- Treating showback as blame rather than information.
- Sending a report once and never again.

### Key ideas

- Showback reports costs to teams without moving money; chargeback bills them.
- Start with showback; chargeback needs accurate tags, a shared-cost rule and a finance process.
- Split shared costs by a written rule everyone understands.
- Azure cost allocation rules and AWS Cost Categories support allocation.
- Reports must reach the owners on a schedule, as information and not blame.

### Key terms

- **Showback**: reporting costs to teams without billing them.
- **Chargeback**: billing teams for their cloud usage internally.
- **Cost allocation rule**: a rule that splits shared costs between owners.
- **FinOps**: the practice of managing cloud spending across engineering and finance.

## Lesson 5: Investigating a cost spike

It is Tuesday morning and a budget alert says that spending this month is forecast to be 60 percent over plan. The question is always the same: what changed, who owns it, and how do we stop it happening again? Investigating a spike is a practical skill, and doing it in a calm, fixed order is what separates a quick answer from an afternoon of guessing.

### Know the usual suspects

Cost spikes come from a short list of causes, and knowing the list tells you where to look first. A new or resized resource, such as a larger database tier or a bigger cluster, raises the baseline from the day it happened. A resource left running after a test keeps billing until someone deletes it. A large **data transfer out** of the cloud, which is priced per gigabyte, can cost far more than the compute that produced it. A rise in log or metric volume, for example a debug setting left on, increases ingestion charges. A change of pricing tier, or the end of a free allowance or a discount, makes the same usage cost more without anything else changing.

### Let the tools raise the alarm

You do not have to spot every spike by eye. **Anomaly detection** watches for spending that departs from the usual pattern and alerts you. AWS **Cost Anomaly Detection** uses monitors, which can follow a service, an account, a tag or a cost category, and subscriptions that send alerts. Azure Cost Management includes anomaly detection alerts for subscriptions. These are tuned to ignore normal swings such as weekends and month-end, so they complement budgets. A budget tells you about a total; an anomaly alert tells you that one thing behaved oddly even though the total is still fine.

### Work from the top down

Resist the urge to open the biggest resource and start guessing. Narrow the search in the same order each time.

1. Confirm the period: when did the cost start to rise, and has the data finished arriving?
2. Group by **service** to find which one grew.
3. Group by **resource group** or account to find where in the organisation it grew.
4. Group by **resource** to find the specific item.
5. Compare with the same days of the previous month to separate a real change from a seasonal pattern.

A spike of 800 dollars a day that begins on the 14th and sits in one resource group, in one service, on one resource, has been narrowed from "the bill is high" to a single machine. The order matters because each step removes most of the remaining haystack. Going straight to the largest resource often leads you to something that is expensive but unchanged, which wastes time and blames the wrong people. Look for what moved, not for what is big, and keep a note of each step so that someone else can repeat your reasoning.

### Link the cost to a change

A cost is almost always the result of a change, and the logs record changes. The Azure activity log (module 47) and AWS CloudTrail show who created, resized or reconfigured the resource, and exactly when. Matching the date a cost stepped up with an event in those logs turns a theory into a fact: "a premium database tier was selected on the 14th by the data team's pipeline." Without that step you are reporting a guess, and a wrong guess sends the team to fix the wrong thing.

### Report it plainly

When you write up the finding, state what grew, by how much, why, who owns it, and what will be done. If cost data is still arriving, say so, and avoid presenting a partial figure as final. Compare the options honestly: resize, delete, schedule a shutdown, or accept it because the business needs it. Not every spike is a mistake, and a launch that brought real customers will legitimately cost more. In that case the right outcome is to raise the forecast and the budget, and to check that cost per customer or per transaction stayed reasonable, since a cost that grows with revenue is healthy. Include the owner's name from the tag in the write-up, and ask them to confirm the explanation before it is sent to finance. If the tag is missing, that itself is a finding to record, because a spike nobody can attribute is harder to prevent from happening again.

### Prevent a repeat

After the fix, close the gap that let it happen. Add a budget or anomaly monitor for the affected scope. Where it fits, add a policy that limits expensive sizes or Regions in test subscriptions. Look at the cost recommendations from tools such as Azure Advisor and AWS Compute Optimizer, which point to idle or oversized resources, and make a note of who will act on them. Finally, tell finance what was found. A spike explained in one email stops being a rumour.

### In practice

- Compare two months by service to see what is new. Each row of the output is one service in one month, so a service that appears or jumps stands out:

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-10-01,End=2026-12-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE
```

- In Azure cost analysis, switch to daily view, group by resource, and sort by cost. Find the day the cost stepped up and look for the resource whose line changes that day.
- Check the activity log for that resource around that day to find the change.
- Write the finding in the ticket: the resource, the owner tag, the cause, the cost effect and the recommended action (resize, delete, schedule shutdown, or accept).

### Common mistakes

- Deleting a resource before finding out who owns it.
- Blaming the biggest service when the real change was a smaller one that tripled.
- Reporting a cause without checking it against the activity log.
- Fixing the spike but setting no alert for next time.
- Closing the ticket without telling finance what was found.

### Key ideas

- Spikes usually come from new or resized resources, forgotten resources, data transfer out, log volume, tier changes or lost discounts.
- Anomaly detection (AWS Cost Anomaly Detection, Azure anomaly alerts) flags unusual spending automatically.
- Narrow the search by period, service, resource group or account, then resource, and compare with the previous month.
- Confirm the cause against the activity log or CloudTrail before reporting it.
- Finish with prevention: alerts, policies and a message to finance.

### Key terms

- **Anomaly detection**: automatic alerting on unusual spending.
- **Idle resource**: a resource that is running and billing but doing no useful work.
- **Cost recommendation**: a tool suggestion to resize, delete or commit to save money.
- **Root cause**: the specific change that produced the extra cost.

## Lesson 6: The FinOps Framework and the FOCUS cost data format

The earlier lessons showed you how to read costs and chase a spike. Each of those can be done as a scramble when someone complains, or as part of a routine that makes the complaints rarer. FinOps is the second way. This lesson covers the shared framework behind that routine, and a common data format that lets you compare bills from different clouds as if they came from one.

### FinOps is a practice, not a product

**FinOps** is a practice in which engineering, finance and business teams manage cloud spend together. It is run as an open framework by the FinOps Foundation. It is not a tool you buy: tools help, but the practice is the habit of looking at the numbers, giving each cost an owner and acting on what you see. The reason it needs all three groups is that none has the whole picture. Engineers know why a cluster is large but not the budget. Finance knows the budget but not what a cluster does. The business knows what a feature is worth.

The framework is built on principles, and these are the ones you will use most. Teams collaborate. Everyone takes ownership of their own usage. Decisions are driven by the business value of the cloud. Cost data is accessible, timely and accurate. The cloud's variable cost model is treated as an advantage, not a threat, because you can scale down as well as up.

### Inform, Optimise, Operate

The classic lifecycle has three stages, and the lessons in this module map onto them. **Inform** means showing who spends what: tags, allocation, showback and clear reports. **Optimise** means acting on what you see: rightsizing, removing waste, scheduling shutdowns and committing to discounts (module 66). **Operate** means making the loop routine, with budgets, regular reviews and clear owners, so improvements stick.

The order matters. A team that rushes to optimise before it can inform will cut the wrong things, because it cannot see which costs belong to whom. Allocation comes before savings. Newer versions of the framework group the same work into domains and capabilities, so check the current version of the framework when you cite it in a document.

### Crawl, Walk, Run

Maturity is described as **Crawl, Walk, Run**. Crawl means the basics exist, even if they are rough. Walk means they are consistent and measured. Run means they are automated and embedded in how teams work. Importantly, a team does not need to be at Run for everything. A small company at Crawl that tags its resources and reviews a budget once a month is already well ahead of one that opens the bill only when finance complains. Pick the next level for the area that hurts most.

### Why a common data format is needed

Every cloud names and shapes its billing data differently. One calls the price "unblended cost", another "cost", and each uses different names for the same service. A company using two clouds must either learn both formats or build conversion code, and reports that mix them are painful to maintain. **FOCUS**, the FinOps Open Cost and Usage Specification, is an open standard that defines a common set of columns and meanings for cost and usage data, so one query can work on data from any provider that supports it.

FOCUS columns describe a charge in vendor-neutral terms. `BilledCost` is what you are invoiced. `EffectiveCost` is the cost after commitment discounts and upfront payments are spread across the usage they cover, so it is the one to use when comparing teams. `ListCost` is the price before discounts. `ChargeCategory` says whether a row is usage, a purchase, a tax, a credit or an adjustment. Others identify the service, the resource, the account and the tags.

### What FOCUS does and does not do

The main providers can export billing data in FOCUS format. Azure Cost Management exports include a FOCUS dataset, and AWS Data Exports offers FOCUS as an export type. The specification has been revised, so confirm which version each export supports before building anything on it.

FOCUS standardises the columns. It does not make the providers' services or discount schemes identical. A virtual machine on one cloud is still not exactly the same product as on another, and commitment discounts still work differently, so you still need judgement. What you gain is that a single query, such as total `EffectiveCost` by `ServiceName` and by one tag, runs on both.

### Making it routine

Pick one measurable thing for each stage to begin with. For Inform, the percentage of spend that carries an owner tag. For Optimise, the savings found from rightsizing and commitments. For Operate, the number of budgets that have an alert and a named owner. Then hold a short monthly review: the top three cost movers, each owner's explanation and one action per mover, and write the decisions down. A review that ends with actions and owners is what turns the framework from a poster on the wall into a practice.

### In practice

- Pick one metric per stage to start with. A common set: **Inform**, the percentage of spend that carries an owner tag; **Optimize**, the savings from rightsizing and commitments; **Operate**, the number of budgets that have an alert and a named owner.
- Create a recurring cost export in Azure so data lands in a storage account on a schedule (look for the FOCUS option when you choose the dataset in Cost Management, under Exports):

```bash
az costmanagement export create --name focus-daily \
  --scope "/subscriptions/<subscription-id>" \
  --type ActualCost --timeframe MonthToDate \
  --storage-account-id <storage-account-resource-id> \
  --storage-container cost-exports --storage-directory focus \
  --recurrence Daily \
  --recurrence-period from="2027-01-01T00:00:00Z" to="2027-12-31T00:00:00Z"
```

The command above creates a standard actual-cost export. The `--type` option of this command accepts only `ActualCost`, `AmortizedCost` and `Usage`, so the FOCUS dataset is chosen in the portal. FOCUS exports are not supported at management group scope, and not for some older billing account types, so check that your scope offers them.
- Once data from two clouds is in the same columns, one query answers both: total `EffectiveCost` by `ServiceName` and by a `Tags` key such as `cost-center`.
- Hold a short monthly review: the top three cost movers, the owners' explanations, and one action each. Write the decision down.

### Common mistakes

- Treating FinOps as the finance team's job, or as the engineers' job, instead of a shared one.
- Chasing the largest possible saving before the data is trustworthy. Allocation comes before optimization.
- Comparing `BilledCost` across months without noticing a one-off purchase such as a reservation. Filter on `ChargeCategory` first.
- Assuming FOCUS removes all differences between providers. It standardizes the columns, not the services or how each provider discounts.
- Setting up an export and never opening it.

### Key ideas

- FinOps is a shared practice between engineering, finance and the business, not a tool.
- The lifecycle is Inform, Optimise, Operate; allocation comes before savings.
- Crawl, Walk, Run describes maturity; a team need not be at Run everywhere.
- FOCUS is an open standard of common columns for billing data from different providers.
- Use `EffectiveCost` to compare teams, `ChargeCategory` to separate one-off purchases, and check the FOCUS version supported.

### Key terms

- **FinOps**: the practice of managing cloud cost through shared ownership between engineering, finance and business teams.
- **Inform, Optimize, Operate**: the three stages of the FinOps lifecycle.
- **Crawl, Walk, Run**: the maturity levels used to judge how established a practice is.
- **FOCUS**: the FinOps Open Cost and Usage Specification, a vendor-neutral format for billing data.
- **EffectiveCost**: the FOCUS cost column that spreads commitment discounts and upfront payments over the usage they cover.
