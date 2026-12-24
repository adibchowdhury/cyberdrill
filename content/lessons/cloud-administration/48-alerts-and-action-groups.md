# Module 48: Alerts and Action Groups

A dashboard only helps when someone is looking at it. Alerts watch for you and reach the right person when something needs action. This module covers alert rules, the difference between metric and log alerts, action groups and notifications, severity and routing, how to keep alerts useful instead of noisy, and the Azure features that manage alerting across many rules. The running example is Northwind Shop's order server, `vm-erp01`, which runs in the resource group `rg-prod`.

## Lesson 1: Alert rules

Module 47 showed how to collect metrics and logs. Collecting them is only half the job, because nobody at Northwind stares at a chart at 03:00 when the order server's disk fills up. The platform has to do the watching. An **alert rule** is how you tell it what to watch for. By the end of this lesson you should be able to describe the three parts of a rule, explain how a condition is evaluated over time, and create a simple rule in Azure and in AWS.

### The three parts of a rule

Every alert rule, on either cloud, answers three questions. What should be watched? That is the **scope**: one VM, every VM in a resource group, or a whole subscription. What counts as a problem? That is the **condition**: for example, "free disk space is below 20 per cent". Who or what should be told? That is the **action**: an email, a text message, a call to another system. A rule with no action still detects the problem, but only someone who opens the portal will ever notice.

The rule is the saved question, and the platform asks it again and again. When the answer is yes, an **alert** is created. Keep these two words apart, because Azure uses them differently. The rule is the standing instruction, and an alert is one occurrence of it firing.

### How a condition is evaluated

A condition is not a single comparison. It has a **threshold**, the value that separates normal from a problem, such as 90 per cent CPU. It has an **aggregation**, which says how the many raw readings in a time span are reduced to one number: average, maximum, minimum, total or count. And it has an **evaluation window** that says how often the rule is checked and over how long a stretch the problem must last.

Take "average CPU above 90 per cent over 15 minutes, checked every 5 minutes". Every five minutes Azure looks at the last 15 minutes of readings, averages them and compares the result with 90. A single 30-second spike to 100 per cent hardly moves the 15-minute average, so nobody is woken for it. A server stuck at 98 per cent for a quarter of an hour fires the alert. The window is how you separate a blip from a problem.

CloudWatch states the same idea with three settings: the **period** (how many seconds each datapoint covers, for example 300), the number of **evaluation periods** (how many datapoints to look at) and **datapoints to alarm** (how many of those must be over the threshold). With a period of 300, three evaluation periods and three datapoints to alarm, you get the same 15-minute rule. Setting datapoints to alarm below the number of periods, such as 2 out of 3, allows for an occasional dip back below the line.

### Alert states

Azure and AWS track an alert differently, and the names matter when you read the portal. In Azure Monitor the system sets the **alert condition**, which is *fired* when the rule's condition is met and *resolved* once it clears. Separately, people set the **user response**, which is *New*, *Acknowledged* or *Closed*, to show who has seen it and who has dealt with it. (You may also see these labelled monitor condition and alert state in some tools and in the API.) Azure keeps alerts for 30 days.

An Amazon CloudWatch **alarm** has no such separate fields. It is a rule and its state in one object, and the state is always one of three values: `OK`, `ALARM`, or `INSUFFICIENT_DATA`. The last means CloudWatch has not received enough readings to decide. That is normal for a brand-new alarm, and for a resource that sends no data, such as a disk volume that is not attached to anything. It can also mean that the agent or the resource stopped reporting, which can itself be a problem worth acting on, so find out which it is. CloudWatch lets you choose how each alarm treats missing data.

### What to alert on

The most common failure of alerting is too much of it, so choose carefully. Alert on **symptoms that people feel**: the service is down, errors are high, pages are slow, a disk is nearly full. Add alerts for **things that will become a problem soon**, such as a disk filling fast enough to be full by morning. Do not alert on every number that moves. A CPU at 70 per cent is a fact about the server, not a reason to interrupt someone.

Each alert should answer four questions for the person receiving it: what is wrong, where, how bad is it, and what should I do first. Put the answer to the last one in the rule's description, because the person reading it at 03:00 may never have seen this system. Alert rules are also resources, so name them in a pattern (`alert-erp01-cpu-high`), define them in templates, and keep them in source control like any other infrastructure.

### In practice

- Create an Azure metric alert for the VM's CPU average above 90 per cent for 15 minutes, checked every 5 minutes. `--severity 2` marks its importance (lesson 4 explains the scale) and `--action` names an action group that must already exist (lesson 3):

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

- The same idea in AWS. The alarm sends to an SNS topic, which lesson 3 explains:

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

- Write what the alert means in its description, including the first thing to check, such as "Check the top processes with Task Manager, then look for a stuck batch job".

### Common mistakes

- Setting the window so short that a brief spike triggers an alert.
- Setting it so long that real problems are found late.
- Alerting without any action, so the alert only appears in a portal nobody opens.
- Ignoring `INSUFFICIENT_DATA` in CloudWatch. It can mean the agent or the resource has stopped reporting, so check before you dismiss it.

### Key ideas

- An alert rule has a scope, a condition and an action.
- A condition combines a threshold, an aggregation and an evaluation window, which separates a blip from a problem.
- Azure separates the alert condition (fired or resolved) from the user response (New, Acknowledged, Closed). CloudWatch alarms are `OK`, `ALARM` or `INSUFFICIENT_DATA`.
- Alert on symptoms and on problems about to happen, and tell the reader what to do first.
- Treat rules as resources: name them, template them and keep them in source control.

### Key terms

- **Alert rule**: the saved scope, condition and action for an alert.
- **Alert**: one occurrence of a rule firing.
- **Alarm**: the CloudWatch name for a rule and its state.
- **Threshold**: the value that separates normal from a problem.
- **Aggregation**: how readings in a time span are reduced to one number, such as average or maximum.
- **Evaluation window**: how often and over how long a condition is checked.
- **Scope**: the resources a rule watches.

## Lesson 2: Metric and log alerts

A rule that watches a number is one kind of alert, but not every problem shows up as a number. Northwind's server can be healthy by every counter and still have someone trying thousands of passwords against it. A deleted VM is not a metric at all. Choosing the right type of alert matters because the types differ in speed, cost and what they can see. This lesson explains the main types in Azure and AWS and gives a simple test for choosing between them.

### Metric alerts: a number crosses a line

A **metric alert** compares a numeric metric with a threshold. Metrics are small, regular readings such as CPU, memory, disk space and request counts, so a metric alert is fast (it can be evaluated every minute) and cheap to run. It is the first choice for the health of a resource. In Azure one metric alert rule can cover many resources of the same type in the same region at once, which keeps a large fleet manageable, because you write one rule instead of fifty.

A threshold can be **static**, a fixed number you choose, or in Azure **dynamic**, where the platform learns the metric's normal pattern and alerts when a value falls outside the expected band. Lesson 6 covers dynamic thresholds. Use a static threshold when there is a hard limit, such as a full disk, and a dynamic one for a metric with daily cycles, such as traffic.

### Log alerts: a query finds a pattern

Some problems can only be found by reading logs: a specific error message or repeated failed sign-ins. A **log alert**, which Azure calls a **log search alert**, runs a query on a schedule and fires when the result meets a condition, such as "more than 5 rows returned". It can express far richer questions than a metric can.

The cost is speed and money. Log alerts run less often than metric alerts, each run is a query that is billed, and the log data arrives after an **ingestion delay**: the time between an event happening and being searchable. A query for "the last minute" may find nothing because the last minute's events have not arrived yet. Use a window that allows for the delay. For the same reason, Microsoft advises against using a log alert to detect that data has stopped arriving, such as a missing VM heartbeat: logs are slower to arrive than metrics, so the alert can fire by mistake. Use a metric alert for that job.

AWS has long reached the same goal in two steps, and has also added log alarms that run a CloudWatch Logs Insights query on a schedule. In the two-step way, a **metric filter** scans a log group and turns matching text into a metric, for example counting lines that contain `ERROR`, and an ordinary alarm watches that metric. CloudWatch also offers **anomaly detection alarms**, which learn a normal band in place of using a fixed number.

One practical point separates good metric alerts from bad ones: the **dimension** a metric is split by. A disk metric can be reported per drive, and a request metric per server or per status code. A rule that averages across all drives can hide one that is nearly full, so for per-drive limits you set the rule to evaluate each drive separately. Azure can then raise a separate alert for each one, and tell you which. Ask what the smallest thing is that must not be allowed to fail alone, and make that the unit the rule evaluates.

### Event alerts: something happened

Sometimes the question is not about a number or a pattern but about an event, such as someone deleting a VM or changing a firewall rule. These actions are recorded in the control plane (the layer where resources are managed). Azure has **activity log alerts** that fire on such events. AWS does the same with **EventBridge** rules that match **CloudTrail** events and send them to a target. Activity log alerts are stateless: they fire every time the event occurs and are not resolved afterwards.

Event alerts are cheap and precise, which makes them good for security. A rule that fires when someone changes a network security group, assigns an owner role or turns off logging catches the changes an attacker, or a mistake, would make. They tell you who did it and when, because the control-plane record includes the caller's identity. They do not tell you whether it was wrong. A person still has to look, so keep their number small and the response clear.

### Choosing the right type

A simple rule of thumb covers most cases. If a number is crossing a line, use a metric alert. If something happened, use an activity log or event alert. If you are looking for text or a pattern in logs, use a log alert. When in doubt, ask whether a metric could show the problem, because a metric alert will be faster and cheaper than the log query that does the same job. Northwind's disk-space alert is a metric, the VM deletion is an activity log alert, and the password-guessing check is a log alert.

| Question | Alert type | Azure | AWS |
| --- | --- | --- | --- |
| Is a number over a limit? | Metric | Metric alert | CloudWatch alarm |
| Did something happen? | Event | Activity log alert | EventBridge rule |
| Does the log show a pattern? | Log | Log search alert | Metric filter and alarm |

### In practice

- A log alert that detects more than 10 failed sign-ins for one user in 15 minutes. The query goes in the alert rule. It counts sign-ins whose `ResultType` is not `"0"` (the code for success) and keeps users whose failures exceed 10:

```kusto
SigninLogs
| where ResultType != "0"
| summarize Failures = count() by UserPrincipalName
| where Failures > 10
```

- An activity log alert for a deleted VM. The condition names the category and the exact operation:

```bash
az monitor activity-log alert create \
  --name alert-vm-deleted \
  --resource-group rg-monitoring \
  --scope /subscriptions/<sub-id> \
  --condition category=Administrative and operationName=Microsoft.Compute/virtualMachines/delete \
  --action-group ag-oncall
```

- Before building a log alert, run its query by hand in Log Analytics. Check that it returns what you expect and how many rows come back, so you know it is cheap enough to run repeatedly.

### Common mistakes

- Using a log alert for something a metric can show, which is slower and more expensive.
- Using a dynamic threshold on a disk, where the right answer is a hard limit.
- Forgetting that logs arrive with a delay and alerting on the last minute only.
- Writing a log query that returns a huge result and costs a lot on every run.

### Key ideas

- Metric alerts compare a number with a threshold. They are fast and cheap, and the first choice for resource health.
- Log alerts run a query on a schedule, so they can find patterns, but they are slower, cost more and are affected by ingestion delay.
- In AWS, a metric filter turns log text into a metric, and an alarm watches it.
- Activity log alerts (Azure) and EventBridge rules (AWS) react to control-plane events.
- A number crossing a line is a metric alert, something that happened is an event alert, and a pattern in text is a log alert.

### Key terms

- **Metric alert**: a rule that compares a metric with a threshold.
- **Log alert**: a rule that runs a query and checks the result.
- **Metric filter**: a CloudWatch setting that turns log text into a metric.
- **Ingestion delay**: the time between an event and the moment it can be searched.
- **Static / dynamic threshold**: a fixed number, or one learned from past behaviour.
- **Activity log alert**: an alert on a control-plane event.

## Lesson 3: Action groups and notifications

An alert rule that detects a problem has done half its job. The other half is making sure someone hears about it and, where it is safe, that a known fix runs without waiting for a human. Northwind's disk alert is useless if its email goes to a mailbox nobody reads. This lesson explains how Azure action groups and AWS SNS topics deliver alerts, what they can notify or trigger, and what a working on-call arrangement needs.

### Action groups in Azure

An **action group** is a reusable list of things that happen when an alert fires. Many alert rules can point at the same group, so changing the group, for example swapping a person on the rota, updates every rule that uses it. That is much safer than editing fifty rules one by one.

Each item in the list is a **receiver**, and it falls into one of two families. The first notifies people: **email**, **SMS**, a **voice call** or a **push notification** to the Azure mobile app. The second triggers automation: a **webhook** (an HTTPS call that passes the alert details to another system), an **Azure Function**, a **Logic App**, an **Automation runbook**, an event hub or a connection to an IT service management (ITSM) tool that opens a ticket. An action group can hold email addresses that have to be verified: Azure sends a new address a one-time passcode, and an unverified address cannot receive alerts or test messages once the check is enforced, so verify the address when you create the group. You can attach up to five action groups to one alert rule, and they run at the same time, in no set order. Azure applies **rate limits** to SMS, voice, push and email notifications for one phone number or address, so a flood of alerts cannot swamp a single person, and it sends a notice when a limit starts to apply. Check the current limits in Azure Monitor's service limits page when you plan the on-call path, because a limit can hide alerts during a large incident.

### Topics and subscribers in AWS

CloudWatch alarms do not send messages themselves. An alarm sends to an **Amazon SNS** (Simple Notification Service) **topic**, a named channel. People and systems **subscribe** to the topic, and SNS delivers every message to all subscribers. Subscribers can be an email address, an SMS number, an HTTPS endpoint, an AWS Lambda function or another queue. The advantage of the design is that the alarm knows nothing about who is listening, so you can change the audience without touching alarms.

For chat, **AWS Chatbot**, which AWS has renamed Amazon Q Developer in chat applications, can post notifications into Slack, Microsoft Teams or Amazon Chime. One detail catches people out: an **email subscription in SNS must be confirmed**. SNS sends the address a message with a link, and until the person clicks it, nothing further is delivered. The subscribe command reports `pending confirmation`, and SNS deletes most subscriptions that stay unconfirmed after 48 hours. An unconfirmed subscription looks fine in a template and fails silently in real use.

A worked example shows how the pieces fit. Northwind's disk alert fires at 02:40. The alert rule points at `ag-oncall`. That group emails the infrastructure mailbox, texts the on-call engineer, and calls a runbook that deletes temporary files older than seven days. The runbook usually frees enough space for the morning, and the text lets the engineer decide whether anything deeper is needed. Each receiver does what suits it: the email leaves a record, the text gets attention and the runbook buys time. If the same alert fires every night, the real fix is to find what keeps filling the disk, and the runbook is only a way of living with it.

### People or automation

Send a notification to **people** when only a person can decide or act. Send it to **automation** when a known, safe, repeatable fix exists, such as clearing a temporary-files folder or scaling out a service. Be cautious: do not auto-restart something you do not understand, because a restart that hides the cause can turn a clear symptom into a mystery. A webhook or runbook should also run with only the permissions it needs, since an alert system that can change resources is an attractive target.

### An on-call plan

Notifications only work if someone is responsible for them. **On-call** means a person or a rota is the named primary contact for a period, with a backup if the primary does not respond. A shared mailbox that nobody reads is not an on-call plan, and neither is one person's personal address, because it stops working when that person is on holiday. Decide who is primary, who is backup and what happens when neither answers, and write it where the team can find it. Name action groups for who they serve, such as `ag-oncall-infra`, and keep the member list current when people join or leave.

### In practice

- Create an action group with an email and an SMS receiver. In `--action sms oncall-sms 1 5555550100`, `1` is the country code and the rest is the number. `--short-name` is the label shown in SMS, and it can be at most 12 characters:

```bash
az monitor action-group create \
  --name ag-oncall --short-name oncall \
  --resource-group rg-monitoring \
  --action email oncall-email oncall@example.com \
  --action sms oncall-sms 1 5555550100
```

- The AWS version: create a topic, then subscribe an email address to it. After the second command, the address must confirm:

```bash
aws sns create-topic --name oncall-topic
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:111122223333:oncall-topic \
  --protocol email --notification-endpoint oncall@example.com
```

- Then send a test. In Azure, use **Test action group** in the portal. In AWS, publish a test message to the topic and confirm that the right person received it on the right device.

### Common mistakes

- Never testing the notification path.
- Sending alerts to one person's personal mailbox. When they are on holiday, nothing arrives.
- Forgetting to confirm an SNS email subscription.
- Giving a webhook or runbook more permissions than it needs.

### Key ideas

- An Azure action group is a reusable list of receivers that notify people or trigger automation.
- AWS alarms publish to an SNS topic, and subscribers receive the messages. Email subscriptions need confirming.
- Azure rate-limits repeated notifications to one person. Know the limits.
- Notify people for decisions, and use automation only for fixes you understand.
- An on-call plan names a primary, a backup and what happens when nobody answers.

### Key terms

- **Action group**: an Azure list of notification and automation actions.
- **Receiver**: one target inside an action group, such as one email address.
- **SNS topic**: an AWS channel that delivers messages to its subscribers.
- **Webhook**: an HTTPS call that sends alert details to another system.
- **Rate limiting**: suspending notifications to one recipient when too many are sent.
- **On-call**: the person or rota responsible for responding right now.

## Lesson 4: Severity and routing

If every alert makes a phone ring at 03:00, people stop answering the phone. If every alert goes to a ticket queue, a real outage waits until morning. Severity and routing solve this: severity says how urgent a problem is, and routing sends it to the right people by the right channel. This lesson shows how each cloud expresses severity, how to design routing that fits the business, and how to avoid false pages during planned work.

### Defining severity

Azure Monitor alert rules have a built-in **severity** from 0 (Critical) to 4 (Verbose). The numbers mean nothing until your team agrees what each one means. A common mapping is that 0 and 1 mean a service is down or about to be, 2 is a warning that needs action today, and 3 and 4 are for information. CloudWatch alarms have no severity field. Teams build the same thing with naming prefixes, tags, or separate SNS topics for each level.

Write your own definitions in plain business terms, not just numbers. For example: **Sev 1** means customers are affected now, so page someone immediately, at any hour. **Sev 2** means it will become an outage soon, so notify during working hours. **Sev 3** means open a ticket and look at it tomorrow. The definitions are what stop an argument at 03:00 about whether an alert should have woken someone.

### Routing

**Routing** means choosing who is notified, and how, from the alert's details. In Azure the usual approach is one action group per team and severity, and each rule points at the right one. In AWS it is one SNS topic per team and level. The routing table is something to agree with the team in advance:

| Severity | Example | Notify | When |
| --- | --- | --- | --- |
| 0 or 1 | Production VM down, disk above 95% | SMS and call to on-call | Immediately, all hours |
| 2 | Disk above 80%, high CPU for 30 minutes | Email and chat | Within working hours |
| 3 | Backup warning, single failed sign-in | Ticket only | Next day |

Also route by environment. An alert from a test VM should never page like one from production, so tag resources with their environment and make the test alerts severity 3 or send them to a different group.

### Changing routing without editing every rule

Once you have dozens of rules, editing each one to change who is notified becomes a chore. Azure **alert processing rules** (lesson 6) sit on top of the alert rules and add or remove action groups for any alerts that match a scope and filter, without editing the rules. They are also how you suppress notifications during planned maintenance. AWS has no equivalent object, but you can disable alarm actions for a window.

AWS also offers **composite alarms**, which combine other alarms with AND, OR and NOT logic. A composite alarm that fires only when CPU is high and latency is also high is quieter than two separate alarms, because high CPU alone, with customers unaffected, is not worth a call.

### Escalation

What if the person who was paged does not answer? **Escalation** is the rule that says if nobody acknowledges the alert within a set time, the next person is notified. Basic action groups and SNS topics do not do this on their own. Teams use an incident-management tool for it, such as PagerDuty or Opsgenie, with the alerts sent to it by webhook. If you do not have such a tool, a manual rule works: the on-call phone must be answered within ten minutes or the backup is called.

### Severity changes over time

A severity is a judgement about impact, and impact changes. A disk at 85 per cent full is a sev 2 today, and the same disk at 97 per cent full an hour later is sev 0. Many teams therefore use two rules on the same metric: a warning at a lower threshold sent to email and chat, and a critical one at a higher threshold that pages. The warning gives the team time to act calmly and the critical rule is the safety net. Check whether a single alert is doing both jobs badly before adding the second.

### Planned maintenance

Maintenance suppression is a practical case of routing by context: the same alert is urgent on a normal night and expected on a patch night. A scheduled patching window will make servers restart, and a restart looks exactly like a failure. If you leave alerts on, the on-call person is paged for work the team planned. Suppress the actions for the window, then turn them back on. The turn-back-on step is the one that gets forgotten, and then the next real problem is silent. Make it a line in the change checklist.

### In practice

- Disable the actions of one alarm for the maintenance window in AWS, then re-enable them. The alarm still evaluates and changes state, but sends nothing:

```bash
aws cloudwatch disable-alarm-actions --alarm-names erp01-cpu-high
# ... do the maintenance ...
aws cloudwatch enable-alarm-actions --alarm-names erp01-cpu-high
```

- In Azure, use an alert processing rule with a start and end time, which re-enables itself (lesson 6).
- Review severity once a month. Any alert that paged someone for something that could have waited should move down.

### Common mistakes

- Marking everything as critical, so nothing is.
- Marking everything as low, so real incidents are missed.
- Forgetting to re-enable alerts after maintenance.
- Paging for a non-production environment at night.

### Key ideas

- Azure severity runs from 0 (Critical) to 4 (Verbose). CloudWatch has none, so teams build it with topics, names or tags.
- Define each level in business terms, with who is notified and when.
- Route by team, severity and environment, using separate action groups or topics.
- Alert processing rules (Azure) and composite alarms (AWS) change routing and reduce noise without editing every alert.
- Escalation notifies the next person when nobody responds, and usually needs an incident tool.
- Suppress alerts for planned maintenance, and always turn them back on.

### Key terms

- **Severity**: how urgent and serious an alert is.
- **Routing**: choosing who is notified based on the alert's details.
- **Alert processing rule**: an Azure rule that changes actions for matching alerts.
- **Composite alarm**: an AWS alarm that combines other alarms.
- **Escalation**: notifying the next person when there is no response.

## Lesson 5: Reducing noisy alerts

Three months after Northwind builds its alerts, the on-call phone buzzes forty times a day. The first week the team read every message. Now they swipe them away, and when the disk on `vm-erp01` really fills up, the alert looks like all the rest. This pattern has a name and a cure. This lesson explains why noise is dangerous, where it comes from, and how to measure and reduce it.

### Why noise is a risk

**Alert fatigue** happens when people receive more alerts than they can act on, so they start ignoring all of them, including the one that mattered. Noise is not a harmless annoyance. It is a security and reliability risk, because it hides real incidents. Fixing it is part of the job and not an optional extra.

A good alert is **actionable**: someone can do something about it. It is **urgent enough** for its channel, so only things that need a response now interrupt a person. And it is **unique**: one problem produces one alert, not ten. If an alert fails any of these tests, change it or remove it.

### Where noise comes from

Most noise has a handful of causes. Thresholds are too tight, so a CPU alert at 70 per cent fires every afternoon when the server is simply busy. Windows are too short, so a five-minute spike that clears by itself still pages someone. One underlying problem triggers many alerts, such as a failed database causing alarms on every application that uses it. A value hovers around the threshold and **flaps**, switching between ok and alarm over and over. And some alerts have no owner, so nobody ever decides whether they are useful.

### How to fix it

Match the fix to the cause. Lengthen the window, or require several datapoints before firing (CloudWatch's "datapoints to alarm" does exactly this). Add a second condition so an alert needs both high CPU and slow responses. Group related alerts, using a composite alarm in AWS or routing everything about one service to one action group in Azure. Look at real data and move the threshold to a level that separates normal from abnormal. If an alert has never led to action, delete it.

Both clouds also help with how often you are told. Azure metric alerts are **stateful** by default: once an alert has fired it does not fire again until the condition has cleared (for a metric alert, when it is not met for three checks in a row), and the resolved notification goes out by email or webhook, instead of a message at every evaluation while the problem continues. Log search alerts can be set to resolve automatically in the same way. Activity log alerts are stateless and fire every time. CloudWatch similarly notifies on a change of state, not on every period.

Flapping deserves a technique of its own, called **hysteresis**: using one threshold to trigger and a different, safer one to recover. An alarm that fires at 80 per cent and clears only at 70 does not flip every time the value wobbles between 79 and 81. Neither service gives you a single setting for this. Requiring several datapoints before firing, and a number of good ones before recovery, comes close, and incident tools can add more.

One cause deserves its own mention, because it grows with the system: **alert storms**. When a shared dependency fails, such as a database, a network link or an identity service, every application that uses it raises its own alerts at once. Thirty alerts in two minutes is a worse experience than one, because the real cause is buried. The remedy is to decide which alert represents the root problem and make the others depend on it. A composite alarm that fires only when the dependency is healthy and the application is not does this in AWS. In Azure you can group alerts by a common action group so one team sees them together, and a processing rule can suppress the downstream ones while the root cause is being fixed.

### Review, then test

Noise returns unless you check it regularly. Once a month, count for each alert how many times it fired, how many led to action, and how many were ignored. Alerts with many firings and little action are the first to change. Record the decision for each one: keep, change, move to a ticket, or delete.

Equally important, **test** that alerts work, from the rule through the notification to a human. A rule that never fires may be perfect or may be broken, and you cannot tell which without trying. Lower a threshold in a test environment, fill a test disk, or use the platform's test tools, and confirm that the right person got the right message.

### In practice

- A small review table after the first month:

| Alert | Fired | Acted on | Decision |
| --- | --- | --- | --- |
| Disk above 80% | 6 | 5 | Keep |
| CPU above 90% for 5 min | 140 | 2 | Change to 15 min |
| VM restarted | 4 | 0 | Move to a ticket |

- Trigger a test safely in AWS. This puts an alarm into the `ALARM` state without changing the resource, which exercises the notification path:

```bash
aws cloudwatch set-alarm-state \
  --alarm-name erp01-cpu-high \
  --state-value ALARM \
  --state-reason "Planned alert test"
```

- The alarm returns to its real state at its next evaluation. Tell the team before you test, so nobody starts an incident.
- In Azure, use **Test action group** to check delivery, and temporarily lower a rule's threshold in a test environment to check the rule itself.

### Common mistakes

- Fixing noise by turning alerts off with no replacement.
- Testing the rule but not the action, or the reverse.
- Letting alerts accumulate with no owner and no review.
- Sending the same alert to five channels, so it counts as five.

### Key ideas

- Alert fatigue makes people ignore real incidents, so reducing noise is a reliability task.
- A good alert is actionable, urgent enough for its channel and unique.
- Noise comes from tight thresholds, short windows, duplicate alerts, flapping and unowned alerts.
- Fix it by lengthening windows, requiring several datapoints, combining conditions, grouping alerts or deleting them.
- Hysteresis uses separate trigger and recovery thresholds to stop flapping.
- Review alert statistics monthly, and test the whole path from rule to person.

### Key terms

- **Alert fatigue**: ignoring alerts because there are too many.
- **Actionable**: an alert that someone can do something about.
- **Flapping**: a state changing back and forth around a threshold.
- **Hysteresis**: using different trigger and recovery thresholds to prevent flapping.
- **Stateful alert**: an alert that notifies on firing and on resolution, not at every evaluation.
- **Alert test**: deliberately causing or simulating an alert to check the full path.

## Lesson 6: Alert processing rules and dynamic thresholds

As the number of alert rules grows, two chores become painful: changing who is notified without editing dozens of rules, and choosing thresholds for metrics that rise and fall through the day. Azure has a feature for each. This lesson explains alert processing rules, which change what happens after an alert fires, and dynamic thresholds, which learn what normal looks like, and shows how to decide when to use them.

### Alert processing rules

An **alert processing rule** changes what happens *after* an alert fires. It is a separate object from the alert rules: it matches fired alerts by scope and filters, and then either **adds action groups** or **removes all action groups**. The second option is called **suppression**. Nothing in the alert rules themselves is edited, so you can have one processing rule affecting hundreds of alert rules, and delete it later to return everything to normal.

Suppression stops the notifications and actions, not the alert. The alert still fires and is still listed in the portal, through Azure Resource Graph, the API and PowerShell, so you keep a record of what happened during the window. A suppressed alert does not send its notification afterwards either, not even when the window ends. That matters in maintenance: if something broke for real during the window, you only learn about it by reading the alert list afterwards.

A processing rule can take up to 30 minutes to start working after you create or change it, and it does not affect Azure Service Health alerts. It can apply always, or **once** between a start time and an end time, or on a **recurring schedule** such as every Saturday night. Planned maintenance is the classic case: the rule matches the resource group being patched, turns notifications off from 22:00 to 02:00, and then stops applying by itself. Nobody has to remember to turn alerting back on.

The **add action groups** option is for routing. If management wants every severity 0 alert in the subscription copied to a leadership channel, one processing rule does it without touching each alert rule. The same pattern lets you send a whole resource group's alerts to the team that owns it.

### Dynamic thresholds

A static threshold is a number you choose, and choosing it is hard for a metric that changes through the day. Northwind's web traffic is low overnight and high at lunchtime. A fixed alert at 1,000 requests per second either fires every lunch or misses a real collapse at 04:00, when 200 requests would already be strange.

A **dynamic threshold** removes the guessing. Azure learns the metric's pattern, including daily and weekly cycles, from up to 10 days of history when the rule is created and keeps updating it. It then alerts when a value falls outside the expected band. You do not set a number. You set how strict to be.

Three settings tune it. The **direction** is above, below, or both: for CPU, usually above, and for traffic, both, since a sudden drop matters too. The **sensitivity** is high, medium or low. High sensitivity alerts on small deviations from the band and so is noisier, and low waits for a large deviation. Medium or low is the usual starting point. The **violations** setting says how many of the last evaluation periods must be outside the band, for example 2 of 4, which stops a single odd reading from firing. Dynamic thresholds are available for metric alerts. Microsoft also offers them for log search alerts, which it labels as a preview feature: you can set them in the portal or with a template, but not yet with the CLI or PowerShell, and not with a one-minute frequency. A dynamic threshold cannot be combined with several conditions in the same metric alert rule.

Before trusting a dynamic threshold, look at its preview. The portal shows the metric's history with the learned band drawn around it and marks where alerts would have fired. If the preview shows alerts on a day everyone knows was normal, increase the violations required or lower the sensitivity. If a real incident from last month would not have fired, raise the sensitivity. It is also worth knowing that a model needs weeks of history to learn weekly patterns, such as quiet weekends, so a new rule may fire on a Monday morning until it has seen a few. A rule also does not alert until it has collected three days and at least 30 samples of data. Treat the first weeks as a tuning period.

### Static or dynamic?

Dynamic thresholds are not always better. A brand-new resource has no history, so the model has nothing to learn from, and a static threshold is the right start. A hard limit has nothing to learn: a disk 95 per cent full is a problem however the week has gone, and a certificate that expires in seven days is a problem whatever the past week looked like. Use **static** for hard limits and **dynamic** for traffic-like metrics that follow the working day. AWS has no processing rule, but you can disable alarm actions for a window. For learned bands it offers **anomaly detection** alarms on a metric.

### In practice

- Suppress notifications for a resource group during a Saturday night maintenance window. The commands come from the `alertsmanagement` CLI extension. `--rule-type RemoveAllActionGroups` is the suppression option:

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

- The rule expires by itself. After the window, check the alert list for anything that fired and still needs attention.
- Create a metric alert with a dynamic threshold. The condition `dynamic medium 2 of 4` means medium sensitivity, firing when 2 of the last 4 evaluation periods are above the learned band:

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

- In the portal, use the chart preview on the rule to see the learned band over past data before you save it.

### Common mistakes

- Suppressing a whole subscription "just for tonight" with no end time, so alerting stays off.
- Setting the scope too wide, so a maintenance rule also silences an unrelated production service.
- Using a dynamic threshold on a metric with a hard limit, such as free disk space.
- Using high sensitivity on a spiky metric and creating more noise than before.
- Forgetting that suppressed alerts still fire, and never reviewing them after the window.

### Key ideas

- An alert processing rule adds or removes action groups for matching fired alerts, without editing the alert rules.
- Suppression stops notifications but keeps the alert visible. A schedule makes it end by itself.
- A dynamic threshold learns a metric's normal band, and you set direction, sensitivity and violations.
- Use dynamic thresholds for traffic-like metrics and static ones for hard limits and new resources.
- AWS uses disabled alarm actions and anomaly detection alarms for the same needs.

### Key terms

- **Alert processing rule**: an Azure rule that adds or removes action groups for matching alerts.
- **Suppression**: stopping notifications and actions for alerts while keeping the alerts themselves.
- **Dynamic threshold**: a threshold learned from the metric's history.
- **Sensitivity**: how far from normal a value must be before a dynamic threshold fires.
- **Anomaly detection alarm**: the CloudWatch alarm type that uses a learned band.
