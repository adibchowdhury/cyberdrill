# Module 65: Cost Management and FinOps

Cloud spending is variable: every resource that is running, stored or transferring data adds to the bill, and any administrator with permission can create more of them. **FinOps** (cloud financial operations) is the habit of making that spending visible, owned and predictable. This module covers reading cost analysis in Azure Cost Management and AWS Cost Explorer, setting budgets and alerts, allocating costs with tags, showback and chargeback, and investigating a cost spike. It builds on the billing basics in module 8 and the tagging in module 7.

## Lesson 1: Reading cost analysis

**Cost analysis** is the part of the cost tools where you slice spending by time, service, resource and tag to answer "where did the money go?".

### Key ideas
- Azure's tool is **Microsoft Cost Management** (under Cost Management + Billing in the portal). AWS's is **Cost Explorer**, part of AWS Billing and Cost Management. Cost Explorer must be turned on once for an account before it shows data.
- Both let you choose a **scope**. In Azure that can be a management group, subscription or resource group, and the scope decides who can see what through their role (module 11). In AWS, the management account of an organization sees all member accounts; a member account sees only itself.
- The main controls are the same everywhere: a **date range**, a **granularity** (daily or monthly), a **group by** (service, resource group, location, linked account, tag) and **filters**.
- Charts show actual cost, and both tools also show a **forecast** of where the month will end up, based on spending so far.
- Costs are not instant. Usage data usually appears hours after the resource ran, so today's chart is incomplete.
- Azure can show costs as actual or **amortized**. Amortized spreads the up-front price of a reservation across the months it covers, which is closer to how teams think about it.

### In practice
- A good first pass is a daily chart for the current month, grouped by service. A jump on one day points to a specific change.
- Then group by resource group, and then by resource, to narrow it down. Download the data as CSV when you need to share it.
- Pull the same view from the AWS CLI:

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

### Key terms
- **Cost analysis**: slicing spend by time, service, resource and tag.
- **Scope**: the set of resources or accounts a cost view covers.
- **Granularity**: whether the chart shows daily or monthly totals.
- **Amortized cost**: a reservation's up-front price spread over its term.

## Lesson 2: Budgets and alerts

A **budget** is a spending limit you set for a scope, with alerts that fire as spending approaches it.

### Key ideas
- Azure budgets belong to a scope (subscription, resource group or management group) and a period such as a month. AWS Budgets can track cost, usage, reserved instance coverage or Savings Plans.
- An alert **threshold** is a percentage of the budget, for example 50, 80 and 100 percent. It can be based on **actual** spend or on **forecasted** spend. A forecast alert at 100 percent warns you before the money is spent.
- Alerts go to email addresses, and both clouds can also call an automation. In Azure a budget can trigger an **action group** (module 48); in AWS a budget can notify an SNS topic.
- By default a budget **does not stop spending**. It only warns. Both clouds can go further: AWS Budgets actions can attach an IAM or service control policy, or stop EC2 or RDS instances, when a threshold is crossed. In Azure you can run a runbook or automation from an action group.
- Because cost data lags, an alert can arrive hours after the threshold was crossed. A budget is a safety net, not a real-time brake.
- A budget needs an owner: an alert nobody reads is the same as no alert.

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

### Key terms
- **Budget**: a spending limit for a scope and period.
- **Threshold**: a percentage of the budget at which an alert fires.
- **Forecasted alert**: a warning based on predicted spend, not spend so far.
- **Budget action**: an automatic response to a threshold, such as applying a policy.

## Lesson 3: Allocating costs with tags

Cost tools can tell you what a resource cost, but only tags can tell you whose it is.

### Key ideas
- A **tag** is a name and value pair on a resource, such as `CostCenter = 1042` or `Owner = web-team`. Cost analysis can group and filter by tag.
- Pick a small, agreed set of tags: owner, cost center, environment and application are the usual ones. Tag names are case-insensitive in Azure, but keep the spelling consistent anyway.
- In AWS you must **activate** a tag as a **cost allocation tag** in the Billing console before it appears in cost reports, and it can take up to a day to show. Tags added later do not relabel past costs.
- In Azure, tags on a resource group are **not** copied to its resources automatically. Cost Management has a tag inheritance setting that applies resource group and subscription tags to the usage records, and Azure Policy can add or enforce tags (module 57).
- Some costs cannot be tagged: support plans, taxes and shared services such as a hub network. Treat them as a shared pool that you split by an agreed rule.
- Tagging is only useful when it is complete. A report where 40 percent of cost is untagged cannot assign anything to anyone.

### In practice
- Add or merge tags on an Azure resource from the CLI without wiping the existing ones:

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
- Expecting tags to appear on past costs.
- Putting personal names in tags that nobody will update when people move.
- Assuming a resource group's tags reach its resources.

### Key terms
- **Tag**: a name and value pair attached to a resource.
- **Cost allocation tag**: an AWS tag activated so it appears in cost reports.
- **Tag inheritance**: applying a parent's tags to the cost records of its resources.
- **Shared cost**: spending that serves several teams and cannot be tagged to one.

## Lesson 4: Showback and chargeback

Once costs are tagged, the organization decides what to do with the numbers. The two common models are showback and chargeback.

### Key ideas
- **Showback** reports each team's cloud costs to them without moving any money. It creates awareness and conversation.
- **Chargeback** goes further: the cost is actually billed to the team's own budget, usually through an internal transfer from finance.
- Showback is the usual starting point. Chargeback needs accurate tags, an agreed way to split shared costs and a finance process behind it.
- Shared costs are split by a rule: evenly, in proportion to direct spend, or by a usage measure. Azure Cost Management has **cost allocation rules** that redistribute shared costs between subscriptions, resource groups or tags. AWS offers **Cost Categories**, which group costs by account, tag or service into named categories for reporting.
- Reports should reach the owners, on a schedule. Azure can email scheduled exports and saved views; AWS Cost Explorer reports and the Cost and Usage Report can be exported to storage for analysis.
- FinOps describes a cycle of **inform** (see the costs), **optimize** (reduce waste, commit to discounts) and **operate** (make it routine). Showback sits in the first stage.

### In practice
- Build one monthly report per team: total cost, the change from last month, the top three services and the untagged remainder.
- Pull cost grouped by the cost-center tag, which is the number each team's report needs (both clouds can also export cost data to storage on a schedule):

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

### Key terms
- **Showback**: reporting costs to teams without billing them.
- **Chargeback**: billing teams for their cloud usage internally.
- **Cost allocation rule**: a rule that splits shared costs between owners.
- **FinOps**: the practice of managing cloud spending across engineering and finance.

## Lesson 5: Investigating a cost spike

When the bill jumps, the question is the same each time: what changed, who owns it, and how do we stop it happening again?

### Key ideas
- **Anomaly detection** watches for spending that departs from the usual pattern. AWS **Cost Anomaly Detection** uses monitors (by service, account, tag or cost category) and subscriptions that send alerts. Azure Cost Management includes anomaly detection alerts for subscriptions.
- Spikes usually come from a short list of causes: a new or resized resource, a resource left running after a test, a large data transfer out of the cloud, a log or metrics volume increase, a change of pricing tier, or the end of a free allowance or discount.
- Work from the top down: confirm the period, find the **service** that grew, then the **resource group or account**, then the **resource**, then compare with the same days of the previous month.
- Link what you find to a change. The Azure activity log (module 47) and AWS CloudTrail show who created or resized the resource and when.
- Report plainly: what grew, by how much, why, who owns it and what will be done. Avoid guessing: if cost data is still arriving, say so.
- After the fix, prevent a repeat with a budget, an anomaly alert and, where it fits, a policy that limits expensive sizes or regions. Advisor-style cost recommendations (Azure Advisor, AWS Compute Optimizer) point to idle or oversized resources.

### In practice
- Compare two months by service to see what is new:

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

### Key terms
- **Anomaly detection**: automatic alerting on unusual spending.
- **Idle resource**: a resource that is running and billing but doing no useful work.
- **Cost recommendation**: a tool suggestion to resize, delete or commit to save money.
- **Root cause**: the specific change that produced the extra cost.
