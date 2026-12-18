# Module 48: Alerts and Action Groups

A dashboard only helps when someone is looking at it. Alerts watch for you and reach the right person when something needs action. This module covers alert rules, the difference between metric and log alerts, action groups and notifications, severity and routing, and how to keep alerts useful instead of noisy.

## Lesson 1: Alert rules

An alert rule is a saved question that the platform asks again and again. When the answer is yes, an alert fires.

### Key ideas
- An **alert rule** has three parts: a **scope** (which resources to watch), a **condition** (what counts as a problem) and an **action** (who or what to tell).
- In Azure Monitor, an **alert** is an instance of a rule being triggered. Azure tracks its **monitor condition** (fired or resolved) and its **alert state** (New, Acknowledged or Closed), which people set.
- In Amazon CloudWatch, an **alarm** watches a metric and is always in one of three states: `OK`, `ALARM` or `INSUFFICIENT_DATA`.
- A condition has a **threshold** (for example, free disk space below 20%), an **aggregation** (average, maximum) and an **evaluation window**: how often the rule is checked and how long the problem must last. CloudWatch expresses this as a period, a number of evaluation periods and "datapoints to alarm".
- Alert on **symptoms people feel** (a service is down, a disk is nearly full, errors are high) and on **things that will become a problem** (a disk filling fast). Do not alert on every number that moves.
- Every alert should answer: what is wrong, where, how bad, and what should I do first.
- Alert rules are resources. Name them clearly, put them in a template, and keep them in source control.

### In practice
- Create an Azure metric alert for a VM CPU average above 90% for 15 minutes. It checks every 5 minutes and sends to an existing action group:

```bash
az monitor metrics alert create \
  --name alert-erp01-cpu-high \
  --resource-group rg-prod \
  --scopes /subscriptions/<sub-id>/resourceGroups/rg-prod/providers/Microsoft.Compute/virtualMachines/vm-erp01 \
  --condition "avg Percentage CPU > 90" \
  --window-size 15m --evaluation-frequency 5m \
  --severity 2 \
  --action ag-oncall
```

- The same idea in AWS:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name erp01-cpu-high \
  --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-0abc123def4567890 \
  --statistic Average --period 300 \
  --evaluation-periods 3 --datapoints-to-alarm 3 \
  --threshold 90 --comparison-operator GreaterThanThreshold \
  --alarm-actions arn:aws:sns:us-east-1:111122223333:oncall-topic
```

- Write what the alert means in its description, including the first thing to check.

### Common mistakes
- Setting the window so short that a brief spike triggers an alert.
- Setting it so long that real problems are found late.
- Alerting without any action, so the alert only appears in a portal nobody opens.
- Ignoring `INSUFFICIENT_DATA` in CloudWatch. It often means the agent or the resource has stopped reporting.

### Key terms
- **Alert rule**: the saved scope, condition and action for an alert.
- **Alarm**: the CloudWatch name for a rule and its state.
- **Threshold**: the value that separates normal from a problem.
- **Evaluation window**: how often and over how long a condition is checked.
- **Scope**: the resources a rule watches.

## Lesson 2: Metric and log alerts

Different questions need different kinds of alerts. Pick the type that matches how you can detect the problem.

### Key ideas
- A **metric alert** compares a number to a threshold. It is fast (it can evaluate every minute) and cheap, which makes it the first choice for resource health such as CPU, memory and disk.
- A **log alert** (Azure calls it a **log search alert**) runs a query on a schedule and fires when the result meets a condition, such as "more than 5 rows". It can find patterns metrics cannot: repeated failed sign-ins, a specific error message, a missing heartbeat.
- In AWS, a **metric filter** turns log text into a metric (for example, counting lines that contain `ERROR`), and an alarm then watches that metric. CloudWatch also supports anomaly detection alarms, which learn a normal band instead of using a fixed threshold.
- Azure also has **activity log alerts** that fire on control-plane events, such as a VM being deleted or an NSG rule being changed. AWS does this with **EventBridge** rules on CloudTrail events.
- A **static threshold** is a fixed number. A **dynamic threshold** (Azure) learns the usual pattern and alerts on deviations. Dynamic thresholds suit metrics with daily cycles. Fixed thresholds suit hard limits such as a full disk.
- Log alerts evaluate less often and cost more than metric alerts, and results arrive after ingestion delay. Use metrics where you can.
- Azure metric alerts can cover many resources of the same type in one rule. That keeps big fleets simple.

### In practice
- A log alert that detects more than 10 failed sign-ins in 15 minutes, written as a query in the alert rule:

```kusto
SigninLogs
| where ResultType != "0"
| summarize Failures = count() by UserPrincipalName
| where Failures > 10
```

- An activity log alert for a deleted VM:

```bash
az monitor activity-log alert create \
  --name alert-vm-deleted \
  --resource-group rg-monitoring \
  --scope /subscriptions/<sub-id> \
  --condition category=Administrative and operationName=Microsoft.Compute/virtualMachines/delete \
  --action-group ag-oncall
```

- A rule of thumb: a number crossing a line is a metric alert, something that happened is an activity log or event alert, and text or a pattern in logs is a log alert.

### Common mistakes
- Using a log alert for something a metric can show, which is slower and more expensive.
- Using a dynamic threshold on a disk, where the right answer is a hard limit.
- Forgetting that logs arrive with a delay and alerting on the last minute only.
- Writing a log query that returns a huge result and costs a lot on every run.

### Key terms
- **Metric alert**: a rule that compares a metric to a threshold.
- **Log alert**: a rule that runs a query and checks the result.
- **Metric filter**: a CloudWatch setting that turns log text into a metric.
- **Dynamic threshold**: a threshold learned from past behaviour.
- **Activity log alert**: an alert on a control-plane event.

## Lesson 3: Action groups and notifications

A rule that detects a problem is useless if nobody hears about it. The action part decides who is told and how.

### Key ideas
- An Azure **action group** is a reusable list of notification and automation steps. Many alert rules can point at the same group, and changing the group updates them all.
- An action group can send an **email**, **SMS**, **voice call** or **push notification** to the Azure mobile app, and can trigger a **webhook**, an **Azure Function**, a **Logic App**, an **Automation runbook** or an ITSM tool.
- Azure limits how often it sends SMS and voice messages to one number, to avoid flooding. Check the current limits on Microsoft Learn when you plan the on-call path.
- In AWS, a CloudWatch alarm sends to an **Amazon SNS topic**. People subscribe to the topic by email, SMS, an HTTPS endpoint or other targets. **AWS Chatbot** (now part of Amazon Q Developer in chat applications) can post to Slack or Teams.
- Email subscriptions in SNS need confirmation: the recipient must click a link before messages are delivered.
- Notify **people** for actions only a person can take, and **automation** for known fixes. Do not auto-restart something you do not understand.
- Notifications need an **on-call** plan: who is primary, who is backup, and what happens when someone does not respond. A shared mailbox that nobody reads is not an on-call plan.
- Use group names that say who they are for, such as `ag-oncall-infra`, and keep the member list current.

### In practice
- Create an action group with an email and an SMS receiver:

```bash
az monitor action-group create \
  --name ag-oncall --short-name oncall \
  --resource-group rg-monitoring \
  --action email oncall-email oncall@example.com \
  --action sms oncall-sms 1 5555550100
```

- The AWS version: create a topic and subscribe to it.

```bash
aws sns create-topic --name oncall-topic
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:111122223333:oncall-topic \
  --protocol email --notification-endpoint oncall@example.com
```

- Then send a test. In Azure, use **Test action group** in the portal. In AWS, publish a test message to the topic and confirm that the right person received it.

### Common mistakes
- Never testing the notification path.
- Sending alerts to one person's personal mailbox. When they are on holiday, nothing arrives.
- Forgetting to confirm an SNS email subscription.
- Giving a webhook or runbook more permissions than it needs.

### Key terms
- **Action group**: an Azure list of notification and automation actions.
- **SNS topic**: an AWS channel that delivers messages to its subscribers.
- **Webhook**: an HTTPS call that sends alert details to another system.
- **On-call**: the person or rota responsible for responding right now.
- **Receiver**: one target inside an action group, such as one email address.

## Lesson 4: Severity and routing

Not every alert deserves a phone call at 3am. Severity and routing make sure urgent problems wake people and small ones wait.

### Key ideas
- Azure Monitor alert rules have a **severity** from 0 (Critical) to 4 (Verbose). A common mapping: 0 and 1 mean a service is down or about to be, 2 is a warning needing action today, 3 and 4 are information.
- CloudWatch alarms have no built-in severity field. Teams create it by using different SNS topics, alarm name prefixes or tags, or by using composite alarms and an incident tool.
- Write down your own definitions. For example: **Sev 1** means customers are affected now, so page someone immediately. **Sev 2** means it will become an outage soon, so notify during working hours. **Sev 3** means a ticket.
- **Routing** sends each alert to the right team. In Azure, use different action groups for each team and severity. In AWS, use a topic per team and level.
- **Alert processing rules** (Azure) let you add or remove action groups for a set of alerts without editing each rule. They are also how you **suppress** notifications during planned maintenance. AWS lets you disable alarm actions for a window.
- A **composite alarm** (AWS) combines other alarms with AND and OR logic, which reduces noise: alert only when CPU is high and latency is also high.
- **Escalation** means that if nobody acknowledges within a set time, the next person is notified. Use an incident tool (such as PagerDuty or Opsgenie, or Azure's own paging channels) for this; basic action groups do not escalate.
- Tag alerts with the environment, so a test VM never pages like production.

### In practice
- A routing table to agree with the team:

| Severity | Example | Notify | When |
|---|---|---|---|
| 0 or 1 | Production VM down, disk above 95% | SMS and call to on-call | Immediately, all hours |
| 2 | Disk above 80%, high CPU for 30 min | Email and chat | Within working hours |
| 3 | Backup warning, single failed sign-in | Ticket only | Next day |

- Suppress planned maintenance by turning off actions for the window. In AWS:

```bash
aws cloudwatch disable-alarm-actions --alarm-names erp01-cpu-high
# ... do the maintenance ...
aws cloudwatch enable-alarm-actions --alarm-names erp01-cpu-high
```

- Always re-enable. Put it in the change checklist.

### Common mistakes
- Marking everything as critical, so nothing is.
- Marking everything as low, so real incidents are missed.
- Forgetting to re-enable alerts after maintenance.
- Paging for a non-production environment at night.

### Key terms
- **Severity**: how urgent and serious an alert is.
- **Routing**: choosing who is notified based on the alert's details.
- **Alert processing rule**: an Azure rule that changes actions for matching alerts.
- **Composite alarm**: an AWS alarm that combines other alarms.
- **Escalation**: notifying the next person when there is no response.

## Lesson 5: Reducing noisy alerts

An alert that fires all the time teaches people to ignore alerts. Fixing noise is part of the job.

### Key ideas
- **Alert fatigue** happens when people receive more alerts than they can act on. They start ignoring all of them, including the real one.
- Every alert should be **actionable** (someone can do something), **urgent enough** for its channel and **unique** (one problem, one alert).
- Common causes of noise: thresholds too tight, windows too short, one problem triggering many alerts, flapping around a threshold, and alerts nobody owns.
- Fixes: lengthen the window, require several datapoints, add a second condition, group related alerts, raise or lower the threshold using real data, or delete the alert.
- Azure alert rules can **auto-resolve** and have **stateful** behaviour: a metric alert notifies when it fires and again when it resolves, instead of every evaluation. CloudWatch notifies on state changes, not on every period.
- Add **hysteresis**: alarm at 80% and recover at 70%, so a value hovering at 79 to 81% does not flip back and forth.
- Review alerts regularly. Count the alerts that fired, which led to action and which were ignored. Remove or fix the worst ones.
- Test alerts before you rely on them: lower the threshold, or fill a test disk, and confirm the full path works from rule to notification to human.

### In practice
- A small review table after the first month:

| Alert | Fired | Acted on | Decision |
|---|---|---|---|
| Disk above 80% | 6 | 5 | Keep |
| CPU above 90% for 5 min | 140 | 2 | Change to 15 min |
| VM restarted | 4 | 0 | Move to a ticket |

- Trigger a test safely. In AWS, set an alarm into the `ALARM` state without changing the resource, which tests the notification path:

```bash
aws cloudwatch set-alarm-state \
  --alarm-name erp01-cpu-high \
  --state-value ALARM \
  --state-reason "Planned alert test"
```

- The alarm returns to its real state at its next evaluation. Tell the team before you test.
- In Azure, use **Test action group** to check delivery, and temporarily lower a rule's threshold in a test environment to check the rule itself.

### Common mistakes
- Fixing noise by turning alerts off with no replacement.
- Testing the rule but not the action, or the reverse.
- Letting alerts accumulate with no owner and no review.
- Sending the same alert to five channels, so it counts as five.

### Key terms
- **Alert fatigue**: ignoring alerts because there are too many.
- **Actionable**: an alert that someone can do something about.
- **Flapping**: a state changing back and forth around a threshold.
- **Hysteresis**: using different trigger and recovery thresholds to prevent flapping.
- **Alert test**: deliberately causing or simulating an alert to check the full path.

## Lesson 6: Alert processing rules and dynamic thresholds

Two Azure features make alerting easier to run at scale: rules that change who is notified without touching each alert rule, and thresholds that learn what normal looks like.

### Key ideas
- An **alert processing rule** changes what happens *after* an alert fires. It matches alerts by scope and filters, then either **adds action groups** or **removes all action groups** (suppression). It does not edit the alert rules themselves.
- Suppression stops the notifications and actions, not the alert. The alert still fires and is still listed in the portal, so you keep a record of what happened during the window.
- A processing rule can apply always, once during a start and end time, or on a recurring schedule such as every Saturday night. Planned maintenance is the classic use.
- Use **add action groups** to route a whole subscription, resource group or severity to one team without editing dozens of alert rules, for example to copy every Sev 0 alert to a management channel.
- A **dynamic threshold** is available for Azure *metric* alerts. Instead of a number you choose, Azure learns the metric's normal pattern, including daily and weekly cycles, and alerts when a value falls outside the expected band.
- You tune a dynamic threshold with a **direction** (above, below or both), a **sensitivity** (high, medium or low) and the number of **violations** in the last evaluation periods. High sensitivity alerts on small deviations, so it is noisier. Low sensitivity needs a large deviation.
- Dynamic thresholds need some metric history before they work well. A brand-new resource has none, so use a static threshold at first.
- Use a **static** threshold for hard limits (disk 95% full, certificate expiry) and a **dynamic** one for traffic-like metrics that rise and fall with the working day.
- AWS has no processing rule, but you can disable alarm actions for a window. For learned bands, CloudWatch has **anomaly detection** alarms.

### In practice
- Suppress notifications for a resource group during a Saturday night maintenance window. The commands come from the `alertsmanagement` CLI extension:

```bash
az extension add --name alertsmanagement

az monitor alert-processing-rule create \
  --name apr-maint-rg-prod \
  --resource-group rg-monitoring \
  --scopes /subscriptions/<sub-id>/resourceGroups/rg-prod \
  --rule-type RemoveAllActionGroups \
  --schedule-start-datetime "2026-12-19 22:00:00" \
  --schedule-end-datetime "2026-12-20 02:00:00" \
  --schedule-time-zone "Central Standard Time" \
  --description "Planned patching window"
```

- The rule expires by itself, so nobody has to remember to re-enable alerting. After the window, check the alert list for anything that fired and still needs attention.
- Create a metric alert with a dynamic threshold. Here the rule fires when average CPU is above the learned band in 2 of the last 4 evaluation periods:

```bash
az monitor metrics alert create \
  --name alert-erp01-cpu-anomaly \
  --resource-group rg-prod \
  --scopes /subscriptions/<sub-id>/resourceGroups/rg-prod/providers/Microsoft.Compute/virtualMachines/vm-erp01 \
  --condition "avg Percentage CPU > dynamic medium 2 of 4" \
  --window-size 15m --evaluation-frequency 5m \
  --severity 3 \
  --action ag-oncall
```

- Use the portal's chart preview on the rule to see the learned band over past data before you save it.
- The AWS equivalent for a learned band is an anomaly detection alarm on a metric, and `aws cloudwatch disable-alarm-actions` for maintenance.

### Common mistakes
- Suppressing a whole subscription "just for tonight" with no end time, so alerting stays off.
- Setting the scope too wide, so a maintenance rule also silences an unrelated production service.
- Using a dynamic threshold on a metric with a hard limit, such as free disk space.
- Using high sensitivity on a spiky metric and creating more noise than before.
- Forgetting that suppressed alerts still fire, and never reviewing them after the window.

### Key terms
- **Alert processing rule**: an Azure rule that adds or removes action groups for matching alerts.
- **Suppression**: stopping notifications and actions for alerts while keeping the alerts themselves.
- **Dynamic threshold**: a metric alert threshold learned from the metric's history.
- **Sensitivity**: how far from normal a value must be before a dynamic threshold fires.
- **Anomaly detection alarm**: the CloudWatch alarm type that uses a learned band.
