# Module 60: Cloud Security Posture Management

Most cloud breaches do not start with clever attacks. They start with a storage account left public, a management port open to the internet, or a service with no logging. Cloud security posture management (CSPM) is the habit and the tooling that finds these misconfigurations before someone else does. This module covers what posture management is, how to read Microsoft Defender for Cloud's secure score, how to decide what to fix first, how to fix the usual problems, how to show progress, and how attack-path analysis connects separate findings into one story. AWS Security Hub plays the same role on AWS. Throughout the module we follow one example: Northwind Dental, a small company that has just taken over a messy Azure subscription.

## Lesson 1: What posture management is

Northwind Dental has run its patient-booking website in Azure for two years. Three different people have built resources in the subscription, and none of them wrote down their settings. The new cloud administrator is asked a simple question: "Is it safe?" Nobody can answer by clicking through hundreds of resources one at a time. Posture management exists to answer that question automatically and keep answering it as things change. By the end of this lesson you should be able to explain what a misconfiguration is, what a posture tool does, which Microsoft and AWS tools do it, and how posture differs from threat detection.

### Why configuration is the main risk

Cloud providers secure their data centres and the platform underneath your resources. You are responsible for how you configure what you create on top (the shared responsibility model from module 2). Each cloud service has dozens of settings, and many defaults favour ease of use over safety. A **misconfiguration** is a setting that the platform allows but that leaves you exposed. Examples are a storage container that lets anyone on the internet read its files, a network rule that allows Remote Desktop (port 3389) from any address, a database with no backup, or an administrator account that signs in with only a password.

Nothing stops you from making these choices, and nothing warns you at the moment you make them. Someone testing a feature on a Friday afternoon turns on public access "just for an hour", and the setting stays for two years. Attackers know this and scan the internet continuously for exactly these gaps, so a misconfiguration can be found within hours of appearing. This is why misconfiguration, not an exotic exploit, is the usual root cause of cloud incidents.

### What a posture tool does

A **security posture** is how well your environment is set up to resist attack. **Posture management** means continuously comparing your resources with a written standard and reporting every difference. It does three jobs in order. First it discovers resources, so you have an inventory you did not have to build by hand. Second it assesses each resource against a **benchmark**, which is a published list of recommended settings, such as the Microsoft cloud security benchmark or the CIS (Center for Internet Security) benchmarks. Third it produces a **recommendation** for every difference it finds, with an explanation and steps to fix it.

The word "continuously" matters. A one-off audit is out of date the moment someone creates a new resource. A posture tool re-checks on a schedule, so the Friday-afternoon public container appears in the report within hours, not at the next yearly audit. Note also what the tool does not do: it reports and recommends, and people or automation must still make the change.

### The tools: Defender for Cloud and Security Hub

In Azure the tool is **Microsoft Defender for Cloud**. When you turn it on for a subscription, it assesses your resources against the Microsoft cloud security benchmark, the same benchmark you can assign through Azure Policy (module 57). Each recommendation is backed by a policy, so governance and posture work together. Defender for Cloud has two CSPM plans. Foundational CSPM is free and gives you the asset inventory, the secure score, security recommendations against the Microsoft cloud security benchmark, and tools for remediation. The paid Defender CSPM plan adds attack-path analysis, the cloud security explorer, risk prioritization, governance rules that assign owners and due dates, regulatory compliance assessments and more. Both plans can also assess AWS accounts and Google Cloud projects once you connect them.

On AWS the equivalent is **AWS Security Hub**. AWS's current documentation calls it Security Hub CSPM; this lesson says Security Hub for short. It collects findings from AWS services and checks your accounts against standards such as the AWS Foundational Security Best Practices standard and the CIS AWS Foundations Benchmark. To receive control findings, AWS says you must enable and configure AWS Config for Security Hub, which records how each resource is set up, so set Config up first.

### Posture is not threat detection

One distinction prevents a common gap in coverage. Posture management asks "is the door unlocked?" Threat detection asks "is someone walking through it right now?" Microsoft Defender for Cloud's workload protection plans and Amazon GuardDuty do the second job, by watching activity for signs of an attack in progress. A locked-down environment can still be attacked through a stolen password, and an environment with perfect monitoring is still easy to break into if the doors are open. You need both, and you should know which one a given alert comes from.

### Where to start

Before turning anything on, write down the scope: which subscriptions or accounts are covered, which standard you are measuring against, and who is responsible for fixing what. For Northwind Dental that is one production subscription, the Microsoft cloud security benchmark, and the new administrator as owner until the application team is named. A tool switched on in one subscription says nothing about the other nine. Then look at the first results with a beginner's eye: you do not need to understand every recommendation on day one. You need to know how many resources are covered, how many recommendations are High, and which resources are exposed to the internet. Those three numbers tell you how big the job is before you choose a method for it.

### In practice

- Check which Defender plans are on for a subscription. Each row is one plan and its pricing tier, Free or Standard:

```bash
az security pricing list --output table
az security pricing show --name CloudPosture
```

If `CloudPosture` shows the Standard tier, the paid Defender CSPM plan is on. If it shows Free, you have only the foundational features.

- Turn on the AWS equivalent in an account and region. The `--enable-default-standards` option also enables the default standards, and Security Hub needs AWS Config set up to deliver control findings:

```bash
aws securityhub enable-security-hub --enable-default-standards
aws securityhub get-enabled-standards
```

- Write down the scope before you start: which subscriptions or accounts, which standard, and who fixes findings.

### Common mistakes

- Turning posture tools on in one subscription or account and assuming the whole organisation is covered.
- Treating the tool as a fix. It only reports; nothing improves until someone acts.
- Confusing posture management with threat detection and skipping one of them.
- Enabling every paid plan without checking cost first (module 8).

### Key ideas

- A misconfiguration is a setting that is allowed but unsafe, and it is the most common root cause of cloud incidents.
- A posture tool discovers resources, assesses them against a benchmark, and recommends fixes, continuously.
- Defender for Cloud (free foundational CSPM, paid Defender CSPM) covers Azure and connected clouds; Security Hub covers AWS.
- Posture asks whether the door is unlocked; threat detection asks whether someone is using it. You need both.

### Key terms

- **Security posture**: how well-configured an environment is against attack.
- **CSPM**: cloud security posture management, continuous checking of configuration against a standard.
- **Misconfiguration**: an allowed but unsafe setting.
- **Benchmark**: a published list of recommended settings, such as the Microsoft cloud security benchmark or the CIS benchmarks.

## Lesson 2: Reading secure score and recommendations

A posture tool on a messy subscription like Northwind's may produce hundreds of recommendations on its first day. Reading a list of hundreds is not a plan. Defender for Cloud therefore condenses its checks into one percentage, the secure score, and groups its recommendations into controls. This lesson teaches you how those numbers are built, so you can read them correctly and avoid being misled by them.

### How the score is built

Each recommendation is a single check, such as "Storage accounts should restrict network access". Related recommendations are grouped into a **security control**, such as "Secure management ports" or "Enable MFA". Every control has a fixed maximum number of points, which shows how much Microsoft weights it. In the classic Azure portal score, Enable MFA is worth 10 points, Secure management ports 8, and a control such as Enable auditing and logging only 1.

A control's current score depends on how many of its resources are healthy. The control's maximum is divided by the total number of healthy and unhealthy resources, and that share is multiplied by the number of healthy ones. Suppose Northwind has ten storage accounts and a four-point encryption control covers them. Each account is worth 0.4 points. Eight healthy accounts earn 3.2 points, and fixing the last two earns the remaining 0.8. The secure score is then the points earned across all controls, divided by the points available, shown as a percentage. For several subscriptions, Defender for Cloud combines them with a weight for each, so the overall figure is not a simple average.

The score is a measuring tool, so it helps to see what it can and cannot tell you. It tells you how much of the benchmark your resources satisfy, weighted by Microsoft's view of importance. It does not tell you whether your most valuable data is safe, because a subscription with a perfect score can still have an administrator whose password was stolen. A low score in a subscription that holds only test machines is less urgent than a good score in one that holds patient records. Use the score to track progress and spot trends, and use your own knowledge of the business to decide what matters.

Two details catch beginners. First, recommendations marked Preview do not count towards the score. Second, the portal now has two scoring models. The classic secure score in the Azure portal works as described here. A newer risk-based cloud secure score in the Microsoft Defender portal also weighs how exposed and how critical each asset is. They give different numbers for the same environment, so always say which one you are quoting.

### Reading one recommendation

Open a recommendation and you see what you need to act on it. It shows a severity (High, Medium or Low), a description of why it matters, the affected resources and the remediation steps. The resources are split into **unhealthy** (fail the check), **healthy** (pass) and **not applicable**. Only unhealthy resources hurt your score, and only the whole set of passing resources earns the control's full points. This is why a control often seems stuck at 90 percent: one forgotten resource, perhaps a storage account in a resource group nobody remembers, holds back the final points. Click through to the unhealthy list for the control and look at that last resource by name. It is usually either a real exposure that deserves attention or a resource that should be deleted.

Many recommendations also offer actions. **Fix** applies a guided or one-click remediation to many resources at once. **Enforce** deploys a policy that corrects new resources automatically, and **Deny** blocks the creation of resources that would fail the check. These two stop the problem returning. **Exempt** records that a recommendation does not apply, either as a waiver or because another control already mitigates it, with a reason you must write down.

### Timing: scores lag behind your fixes

You fix a problem and the score does not move. This is normal. Defender for Cloud recalculates each control about every eight hours per subscription, and recommendations inside a control can refresh more often than the control itself. Judge a fix by whether the individual recommendation turns healthy, and judge the score after the next cycle. Reopening a ticket because the percentage did not change an hour later wastes everyone's time. The same lag applies to new resources: a storage account created this morning may not be assessed until the next cycle, so a clean report today does not prove tomorrow's resources are clean.

### AWS Security Hub findings

Security Hub uses different words for similar ideas. Each **finding** is the result of one check on one resource. It carries a severity label (Critical, High, Medium, Low or Informational), a compliance status (Passed or Failed) and a workflow status that records what people did about it (New, Notified, Suppressed or Resolved). Each enabled standard also has its own security score. The questions you ask are the same as in Azure: which findings are failed and active, and which are most severe?

### In practice

- In the Azure portal open **Microsoft Defender for Cloud**, then **Recommendations**. Group by control and sort by severity.
- Read the score and the unhealthy assessments from the command line. The first command lists the secure score, the second lists failing checks and the resource each one affects:

```bash
az security secure-scores list --output table
az security assessment list --query "[?status.code=='Unhealthy'].{name:displayName, resource:resourceDetails.Id}" --output table
```

- Query across many subscriptions with Azure Resource Graph. The `securityresources` table holds Defender data, and this query counts unhealthy assessments by name:

```bash
az graph query -q "securityresources | where type == 'microsoft.security/assessments' | extend status = tostring(properties.status.code) | where status == 'Unhealthy' | summarize count() by tostring(properties.displayName) | order by count_ desc"
```

- Pull failed critical findings in AWS. The filter keeps only critical, failed, active findings:

```bash
aws securityhub get-findings \
  --filters '{"SeverityLabel":[{"Value":"CRITICAL","Comparison":"EQUALS"}],"ComplianceStatus":[{"Value":"FAILED","Comparison":"EQUALS"}],"RecordState":[{"Value":"ACTIVE","Comparison":"EQUALS"}]}' \
  --max-items 20
```

### Common mistakes

- Chasing the percentage instead of the risk. One high-severity exposed database matters more than ten low-severity tags.
- Expecting the score to change immediately after a fix.
- Reading an unhealthy count as the number of problems, when one misconfigured template can create hundreds of unhealthy resources.
- Exempting a recommendation just to make the score look better.

### Key ideas

- Secure score is points earned divided by points available, and controls are worth different numbers of points.
- A control earns points in proportion to its healthy resources, so you finish it by fixing the last unhealthy ones.
- Fix, Enforce, Deny and Exempt are the actions; Enforce and Deny stop new problems.
- Scores refresh about every eight hours, and the classic and risk-based scores are different models.
- In Security Hub, a finding has a severity, a compliance status and a workflow status.

### Key terms

- **Secure score**: a percentage that summarises how many security checks pass.
- **Security control**: a group of related recommendations worth a set number of points.
- **Recommendation**: a specific action to improve security.
- **Finding**: in AWS Security Hub, a record of a check result for one resource.

## Lesson 3: Prioritizing findings

Northwind's first scan reports 140 unhealthy resources across 30 recommendations. The administrator has a part-time week to spend on them. Fixing them in the order the portal happens to list them would be a poor use of that week. Prioritising means choosing what to fix first so that each hour removes as much real risk as possible. This lesson gives you a method you can explain to a manager.

### Risk and effort

Every finding has two properties you can estimate. **Risk** is how bad it would be if an attacker used it. **Effort** is how long and how disruptive the fix is. The best first targets are high risk and low effort. Low-risk, high-effort items go last, and sometimes nowhere.

The severity label on a recommendation is a starting point for risk, not the answer. A "Medium" finding on an internet-facing server that holds customer records may deserve more urgency than a "High" finding on an isolated test machine. Raise your estimate of risk when the resource is **internet-facing**, holds **sensitive data**, has **broad permissions**, or is in **production**. Lower it when the resource is isolated, empty, or about to be deleted. At Northwind, a public storage account that holds exported patient appointment lists outranks a public one that holds website logos, even though the recommendation text is identical.

### Seeing the chain

Findings rarely act alone. A VM with an open management port is bad. The same VM with a managed identity that can read every secret in a Key Vault is much worse, because an attacker who breaks into the VM inherits that access. The path from the internet to the secrets is an **attack path**, and Defender CSPM's attack-path analysis draws these chains for you (Lesson 6 covers it in detail). The key lesson for prioritising is that removing one link breaks the whole chain, so findings that sit on a path with something valuable at the end go first.

### Quick wins and risky fixes

A **quick win** is a fix with a large risk reduction and small effort, such as turning off public blob access on an account that never needed it, or requiring HTTPS. Do these first, because they show visible progress and build trust with the team.

Other fixes can hurt. Closing a port can cut off an application that quietly depends on it, and enforcing a minimum TLS version can break an old client that cannot speak the newer protocol. Take a concrete case. Northwind's web VM has RDP open to the internet, and the finding looks like an easy delete. Before deleting the rule, look at the network security group's flow logs or ask the team who connects to the machine. You may find that the accounting contractor connects from home every month. Deleting the rule without warning breaks their work and teaches the team to resent security changes. Replacing the rule with Bastion or just-in-time access first, and then deleting it, removes the risk and keeps the contractor working. The same pattern applies to most fixes: introduce the safe alternative, move people over, then remove the unsafe setting.

Before you change a production resource, find out who uses it, test the change somewhere safe, and schedule it in a change window with a rollback plan (module 59). The **blast radius**, meaning how much is affected if a change goes wrong or a resource is compromised, belongs in your thinking on both sides.

Finally, some items need a decision rather than a technician. A legacy VPN that cannot support MFA, a budget request for a paid plan, or a request to exempt a recommendation all belong to someone with authority. Send them to the resource owner with a short explanation and a deadline, and do not let them sit in your queue.

### Making the ranking visible

Write the ranking down. A short table with columns for the recommendation, severity, exposure, effort and order gives you something to show the application team, and it protects you when someone asks why their item is last. Group findings by owner so each team gets one list of its own items instead of fifty separate alerts. Resource tags (module 7) make this easy: if every resource carries an `owner` or `team` tag, a single query can split the report by team. If the tags are missing, that is itself a finding worth fixing first, because every later step depends on knowing who to ask.

Review the ranking after each round. Once the public storage account is fixed, the next item moves up, and new findings appear as people create resources. A ranking is a living list, and a weekly fifteen-minute review keeps it honest.

### In practice

- Build a ranking table such as this one for Northwind:

| Recommendation | Severity | Exposure | Effort | Order |
|---|---|---|---|---|
| Storage allows public blob access | High | Internet | Low | 1 |
| Management ports open to the internet | High | Internet | Medium | 2 |
| MFA not enforced for admins | High | Identity | Medium | 3 |
| Diagnostic logs not enabled | Medium | Internal | Low | 4 |
| Tags missing | Low | Internal | Low | 5 |

- Export the unhealthy list grouped by resource group so you can send each owner their own items, using the Resource Graph query from Lesson 2.
- Record the reason for each ranking in a note.

### Common mistakes

- Sorting only by severity and ignoring whether the resource is exposed.
- Sorting only by effort and fixing easy low-value items first.
- Fixing production directly without checking what depends on it.
- Leaving out the owner, so findings sit with the security team forever.

### Key ideas

- Rank by risk and effort, and do high-risk, low-effort items first.
- Raise risk for internet exposure, sensitive data, broad permissions and production.
- Findings on an attack path to something valuable go first, because one fix breaks the chain.
- Test risky fixes, and send decisions to the owner who can make them.

### Key terms

- **Attack path**: a chain of weaknesses that together let an attacker reach something valuable.
- **Quick win**: a fix with high risk reduction and low effort.
- **Blast radius**: how much is affected if a resource is compromised or a change goes wrong.
- **Remediation**: the action that fixes a finding.

## Lesson 4: Fixing common misconfigurations

A handful of misconfigurations account for most of the findings in any cloud environment. If you know the fix for each, and why it works, you can clear a large share of a report in a few days. This lesson walks through the usual suspects in Northwind's subscription and gives the command for each.

### Public storage and unencrypted transfer

A storage account lets people read files over the internet, and each container can be set to allow anonymous reads. That is sometimes intended, as for a public website's images, but it is a disaster for exports and backups. Anyone who guesses or finds the address can download the files, and search tools exist that list open containers by name. The fix has two parts. Turn off anonymous blob access on the account, which overrides any container that was set to public, and require secure transfer so the account only accepts HTTPS and a modern TLS version. Before you do it, check whether anything legitimately reads from the account without signing in, or you will take a website's images offline. On AWS the equivalent is **S3 Block Public Access**, a set of four settings that override any bucket policy or access list that would make data public.

### Management ports open to the internet

Remote Desktop (3389) and SSH (22) let administrators manage servers. Attackers try passwords against them all day. A rule that allows them from "Any" source is among the most common serious findings. Even a strong password does not make this safe: the login page itself is exposed, so every bot on the internet can try it, and any flaw found in the remote-access service reaches you directly. The fix is to delete the rule and give administrators another way in: Azure Bastion, which opens a session through the portal over HTTPS, or just-in-time VM access (module 15), which opens the port for one named person for a limited time. On AWS, Systems Manager Session Manager gives shell access with no open inbound port at all. Find out who uses the rule before you remove it.

### Weak identity

A password alone is not enough for an administrator, because passwords are guessed, reused and phished. Require multi-factor authentication for every administrator through Conditional Access or security defaults (module 13), and remove permanent Owner roles that nobody needs, using the just-in-time approach from module 15. Identity findings carry high weight in the secure score because a stolen administrator account hands over everything else. Roll the change out carefully: enforce MFA first for a small group of administrators, check that each of them has registered a method and can sign in, and keep two emergency accounts excluded from the policy, stored safely and monitored, so a mistake in the policy cannot lock everyone out of the tenant. Then widen the policy to all administrators, and finally to ordinary users.

### Missing logs and unprotected secrets

If something goes wrong and no logs exist, you cannot say what happened. Send diagnostic logs to a Log Analytics workspace, and on AWS turn on CloudTrail with a trail that covers all regions (modules 47 and 49). For secrets, turn on soft delete and purge protection in Key Vault so an attacker, or a mistake, cannot permanently destroy keys (module 61). Purge protection cannot be turned off once it is enabled, so make sure you want it. Soft delete keeps a deleted vault or secret recoverable for a retention period, and purge protection stops anyone, including an administrator, from permanently removing it before that period ends. The price is that you cannot immediately reuse the vault name after a deletion, which is a small cost against losing the keys that encrypt your data.

### Fix the cause, not only the symptom

If a template or pipeline creates the problem, a manual fix will be undone the next time it runs, and the finding returns. Change the template, and use an Azure Policy `Deny` effect (module 57) to stop the bad setting at creation. Whatever you change, note the old value and the date so you can reverse it, and put the change through whatever approval your organisation requires. For many resources at once, a **remediation task** applies a policy's fix to every non-compliant resource, which saves hours but changes many things in one action, so run it on one resource group first and read the result. After a fix, wait for the next assessment and confirm the recommendation turned healthy. A fix you never verified is only a belief.

### In practice

- Block public blob access and require HTTPS and TLS 1.2 on Northwind's storage account. `--allow-blob-public-access false` is the part that turns off anonymous reads:

```bash
az storage account update --name stappdata01 --resource-group rg-prod \
  --allow-blob-public-access false \
  --https-only true \
  --min-tls-version TLS1_2
```

- List the rules on a network security group, then delete the one that opens RDP to everyone:

```bash
az network nsg rule list --resource-group rg-prod --nsg-name nsg-web --output table
az network nsg rule delete --resource-group rg-prod --nsg-name nsg-web --name allow-rdp-any
```

- Protect a Key Vault from permanent deletion:

```bash
az keyvault update --name kv-app-prod --resource-group rg-prod --enable-purge-protection true
```

- The AWS equivalents: block public access for an S3 bucket, then create and start a CloudTrail trail that covers every region:

```bash
aws s3api put-public-access-block --bucket example-app-data \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws cloudtrail create-trail --name org-trail --s3-bucket-name example-trail-logs --is-multi-region-trail
aws cloudtrail start-logging --name org-trail
```

### Common mistakes

- Deleting a firewall rule without checking who needs it, then taking a service offline.
- Fixing a resource by hand while the template that created it stays unchanged.
- Enabling purge protection without realising it cannot be turned off afterwards.
- Making changes with no ticket, no note and no way back.

### Key ideas

- Most findings come from public storage, open management ports, weak identity, missing logs and unprotected secrets.
- Replace open management ports with Bastion, just-in-time access or Session Manager.
- Fix the template or add a Deny policy, or the problem comes back.
- Record the old value of everything you change.

### Key terms

- **Block Public Access**: an S3 setting that overrides any rule that would make data public.
- **Just-in-time access**: opening a management port for a named person for a limited time.
- **Purge protection**: a Key Vault setting that stops deleted vaults and secrets being permanently removed before the retention period ends.
- **Remediation task**: an automated fix applied to many non-compliant resources.

## Lesson 5: Tracking progress

Two weeks after the first scan, Northwind's manager asks whether the clean-up is working. If the administrator can answer only "I think so", the effort looks like guesswork. Tracking turns a one-time clean-up into a process you can show. This lesson covers what to measure, where the numbers live, and how to report them.

### Measure before you change

You cannot show improvement without a starting point. Before the first fix, record a **baseline**: the secure score, the number of High findings, and the number of unhealthy resources for the most important recommendations. Save it as a file with a date. After each round of fixes, record the same numbers again. This costs ten minutes and is the difference between "it feels better" and "High findings fell from 14 to 6". Keep the files in a shared location, not on your laptop, so whoever takes over from you can see where the work started.

### Read trends, not single numbers

Scores move for reasons that are not your fault. Creating new resources adds unhealthy ones, a benchmark update adds recommendations, and from 30 June 2026 Microsoft counts more than 200 new AWS and Google Cloud recommendations towards the score. A score that drops after a quarter is a reason to look at what changed, not proof that your work failed. Defender for Cloud keeps score history and offers a Secure Score Over Time workbook, and **continuous export** can send recommendations and score data to a Log Analytics workspace or an Event Hub, so you can chart them, alert on changes and keep history as long as you like.

### Make ownership automatic

A weekly rhythm keeps the work moving. Once a week, refresh the numbers, compare them with the last round, note what changed and why, and pick the next few items. After a month, the pattern shows which teams fix findings quickly and which need help. If the same kind of finding keeps coming back, the cause is upstream: a template, a pipeline or a missing policy, and the fix belongs there (module 57).

Reports do not fix things; owners do. The paid Defender CSPM plan has **governance rules** that assign recommendations to named owners with a due date and send reminders when they are late. This removes the need for you to chase people by email. In AWS Security Hub, the workflow status plays the same role: mark a finding Notified when you have told its owner, Resolved when it is fixed, and Suppressed only when the risk is accepted. A suppression without a note and a review date is the same as ignoring the problem.

### Reporting to people who are not engineers

A manager does not want a screenshot of every page. They want to know what was found, what was fixed, what remains, and what needs a decision from them. Keep the report to a few numbers and a few sentences, and put the decisions at the end where they are hard to miss. Accepting a risk is a legitimate outcome, but only when a named person decides it, with a reason and a review date. A good report leaves no doubt about what happens next. Compare "Score is 61 percent" with "Score rose from 38 to 61 percent. Six High findings remain; three need a decision from the network team about the old VPN by 14 January." The second tells the reader what was achieved, what is left and what they must do. Do not expect 100 percent. Some recommendations do not apply, and some risks are accepted on purpose.

### Worked example: one round at Northwind

Seeing the steps together makes the method concrete. On Monday the administrator saves the baseline: a secure score of 38 percent and 14 High findings. On Tuesday and Wednesday she fixes the quick wins, which are public blob access on three storage accounts and HTTPS-only on the same three. On Thursday she replaces the open RDP rules with just-in-time access and enables purge protection on the vault. On Friday she exports the numbers again, which will not have fully updated because of the eight-hour cycle, so she waits until Monday to write the report. The following Monday the score reads 61 percent, and she can say exactly which fixes produced the change. The weekly cycle of measure, fix, wait and measure again is what makes the work trustworthy to others.

If the score had not risen, the same records would tell her why. She could compare the two exports, see which recommendations are still unhealthy, and find, for example, that a deployment pipeline recreated an open rule on Wednesday night. Without a baseline, that discovery would take days of guessing.

### In practice

- Save the baseline to files you can compare later. The first command saves the full score data; the second counts how many resources fail each recommendation:

```bash
az security secure-scores list --output json > secure-score-baseline.json
az security assessment list --query "[?status.code=='Unhealthy'].displayName" --output tsv | sort | uniq -c | sort -rn > open-findings-before.txt
```

- Suppress an AWS finding you have formally accepted, with a reason and a review date in the note:

```bash
aws securityhub batch-update-findings \
  --finding-identifiers Id=<finding-id>,ProductArn=<product-arn> \
  --workflow Status=SUPPRESSED \
  --note Text="Accepted: public marketing site, no private data. Review 2027-06",UpdatedBy=cloud-admin
```

- Write a short closing note for the manager:

```text
Secure score: 38% -> 61%. High findings: 14 -> 6.
Fixed: public blob access (3 accounts), HTTPS-only (3), RDP open to internet (2), Key Vault purge protection (1), admin MFA (4 users).
Remaining: 6 High, 3 need an owner decision (legacy VPN).
Next review: 2027-01-14.
```

### Common mistakes

- Not recording a baseline, so improvement cannot be shown.
- Expecting 100%. Some recommendations do not apply or are accepted risks.
- Suppressing findings without a reason or a review date.
- Reporting the score alone and not saying which risks were removed.

### Key ideas

- Record a baseline before you start, and compare the same numbers each round.
- Look at trends; scores can fall for reasons outside your control.
- Export score and recommendation data to a workspace to keep history.
- Governance rules and workflow statuses put a named owner and a date on every finding.
- Report what was found, fixed, remaining and needs a decision.

### Key terms

- **Baseline**: the starting measurement you compare progress against.
- **Continuous export**: automatically sending recommendations and score data to a workspace or hub.
- **Governance rule**: a Defender CSPM rule that assigns recommendations to owners with deadlines.
- **Risk acceptance**: a recorded decision to leave a finding open, with a reason and an owner.

## Lesson 6: Attack-path analysis and the cloud security explorer

After the first round of fixes, Northwind's report still shows 22 findings with the same High severity. They look equally urgent, but they are not. A long list of recommendations treats each finding as a separate problem. Attackers do not: they chain a weakness at the edge to a weakness inside to reach something valuable. Attack-path analysis shows those chains, so you can fix the one finding that breaks the most of them. This lesson explains how the chains are built, how to read one, and how to ask your own questions with the cloud security explorer.

### The cloud security graph

To find chains, Defender for Cloud needs a map. It builds a **cloud security graph**: resources, identities, network exposure, vulnerabilities and permissions are the nodes, and the relationships between them are the connections. A VM is connected to the managed identity it runs as, the identity is connected to the Key Vault it can read, and the VM is connected to the internet if a network rule allows inbound traffic. The graph is part of the paid Defender CSPM plan, which sits on top of the free foundational features (secure score and basic recommendations).

The graph is only as complete as your onboarding. Resources in subscriptions that the plan does not cover do not appear in it, so a path that passes through an uncovered subscription is invisible. It can also include AWS and Google Cloud accounts once they are connected, so one view can span the clouds you run.

### Reading an attack path

An **attack path** is a route through the graph from an entry point, usually something exposed to the internet, to a high-value target such as a database or a Key Vault holding secrets. Defender for Cloud shows each path as a sequence of steps, with the recommendations behind each step. Suppose the path at Northwind is: an internet-exposed VM, which has a known vulnerability, which runs as a managed identity with the Contributor role, which can read the vault that holds the database password. Every link is a separate recommendation that, on its own, might look like a medium-severity item.

Paths are ranked by risk. A path that joins exposure, a vulnerability, broad permissions and sensitive data ranks well above a lone medium finding, because an attacker could really follow it. That ranking is why working from paths beats working from the raw list.

### Breaking the path

The useful property of a path is that fixing any one link breaks it. You could patch the vulnerability, close the exposed port, or narrow the identity's role to what the VM actually needs. Choose the link that is cheapest and safest to remove, and do the rest later as defence in depth. Do not suppress or hide a path to make a count go down. A hidden path is still a route an attacker can walk. After a fix, wait for the next analysis cycle before you expect the path to disappear, since the graph refreshes on a schedule, not instantly.

### Asking your own questions with the explorer

The **cloud security explorer** is a query builder over the same graph. You pick a resource type, add conditions such as "has high severity vulnerabilities" or "is exposed to the internet", and add connections such as "can authenticate as" or "has permissions to". You do not write code. For example, "virtual machines that are exposed to the internet and have high severity vulnerabilities" lists exactly the machines an attacker would try first. Prebuilt templates cover common questions, and you can save your own and rerun them each week. The explorer is how you answer a manager who asks "do we have anything like the server that was in the news?"

### AWS and other clouds

The same thinking applies on AWS, even with different tools: look for a public instance, an overly broad instance role and a sensitive bucket in the same chain, and remove one link. Defender for Cloud can draw these paths across AWS too once the account is connected. Whichever tool you use, the habit is to ask the same two questions of every finding: can an attacker reach it from outside, and what could they reach next? A finding that answers "yes" and "something valuable" belongs at the top of the list. A finding that answers "no" to both can wait, even if its severity label is High. This does not mean you ignore low-exposure findings, since an attacker who gets inside through a different route may use them later. It means you order your work by what an attacker can really do today.

### In practice

- In the Azure portal open **Microsoft Defender for Cloud**, then **Attack path analysis** (portal menus change over time, so look for "Attack path"). Open the highest-risk path and read it from the entry point to the target.
- Under each step open the linked recommendation. Fix the one that is cheapest and removes the most risk, then check that the path disappears. After you resolve a path, it can take up to 24 hours to leave the list.
- In **Cloud Security Explorer**, build the question "virtual machines that are exposed to the internet and have high severity vulnerabilities". Save it or use the matching template, and run it weekly.
- The recommendations behind paths are ordinary assessments, so the earlier commands still work. This Resource Graph query lists the unhealthy ones:

```bash
az graph query -q "securityresources | where type == 'microsoft.security/assessments' | where properties.status.code == 'Unhealthy' | project name, display = properties.displayName" --output table
```

### Common mistakes

- Treating the attack-path count as a score to drive to zero by suppressing paths instead of fixing recommendations.
- Fixing every low-risk finding first because it is quick, while a path to production data stays open.
- Assuming the free tier shows attack paths. They need Defender CSPM, so check the plan before promising them in a report.
- Forgetting that a fix does not show up straight away, and reopening the same ticket.
- Running a query in the explorer once and never saving it, so the same question is rebuilt by hand each month.

### Key ideas

- The cloud security graph links resources, identities, exposure and vulnerabilities.
- An attack path runs from an exposed entry point to something valuable, and fixing one link breaks it.
- Work from the highest-risk paths, not the raw list.
- The cloud security explorer lets you query the graph and save the question.
- Both attack paths and the explorer need the paid Defender CSPM plan and full onboarding.

### Key terms

- **Attack path**: a chain of linked weaknesses from an exposed entry point to a valuable target.
- **Cloud security graph**: the relationship map of resources, identities, exposure and findings that Defender CSPM builds.
- **Cloud security explorer**: a query builder over the cloud security graph.
- **Defender CSPM**: the paid Defender for Cloud plan that adds attack-path analysis, the explorer and governance rules.
