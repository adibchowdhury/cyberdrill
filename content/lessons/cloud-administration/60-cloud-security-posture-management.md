# Module 60: Cloud Security Posture Management

Most cloud breaches do not start with clever attacks. They start with a storage account left public, a management port open to the internet, or a service with no logging. Cloud security posture management (CSPM) is the habit and the tooling that finds these misconfigurations before someone else does. This module covers what posture management is, how to read Microsoft Defender for Cloud's secure score, how to decide what to fix first, how to fix the usual problems, and how to show progress. AWS Security Hub plays the same role on AWS.

## Lesson 1: What posture management is

**Security posture** is how well your cloud environment is configured to resist attack. **Posture management** continuously compares your resources with a security standard and tells you where they differ.

### Key ideas
- A **misconfiguration** is a setting that is allowed but unsafe: public blob access, a network rule open to `0.0.0.0/0`, a database without encryption or backup, a user with no MFA. It is the most common root cause of cloud incidents.
- Posture tools do three jobs: **discover** resources, **assess** them against a benchmark, and **recommend** a fix. They find problems; people (or automation) still fix them.
- **Microsoft Defender for Cloud** is Azure's tool. Its free tier, called foundational CSPM, gives you the secure score, security recommendations and the compliance dashboard for Azure. The paid **Defender CSPM** plan adds extras such as attack path analysis and governance rules that assign owners and due dates. Defender for Cloud can also assess AWS and Google Cloud accounts through connectors.
- The default standard in Defender for Cloud is the **Microsoft cloud security benchmark**, the same benchmark you can assign through Azure Policy (module 57). Each recommendation is backed by a policy, so governance and posture work together.
- **AWS Security Hub** collects findings from AWS services and checks your accounts against standards such as the AWS Foundational Security Best Practices standard and the CIS AWS Foundations Benchmark. It relies on AWS Config to record resource settings.
- **Posture management is different from threat detection.** Posture asks "is the door unlocked?". Threat detection (the Defender plans, Amazon GuardDuty) asks "is someone walking through it?". You need both.

### In practice
- Check which Defender plans are on for a subscription, including the posture plan:

```bash
az security pricing list --output table
az security pricing show --name CloudPosture
```

- Turn on the AWS equivalent in an account and region. Security Hub needs AWS Config recording turned on first:

```bash
aws securityhub enable-security-hub --enable-default-standards
aws securityhub get-enabled-standards
```

- Write down the scope before you start: which subscriptions or accounts, which standard, and who is responsible for fixing findings.

### Common mistakes
- Turning posture tools on in one subscription or account and assuming the whole organisation is covered.
- Treating the tool as a fix. It only reports; nothing improves until someone acts.
- Confusing posture management with threat detection and skipping one of them.
- Enabling every paid plan without checking cost first (module 8).

### Key terms
- **Security posture**: how well-configured an environment is against attack.
- **CSPM**: cloud security posture management, continuous checking of configuration against a standard.
- **Misconfiguration**: an allowed but unsafe setting.
- **Benchmark**: a published list of recommended settings, such as the Microsoft cloud security benchmark or the CIS benchmarks.

## Lesson 2: Reading secure score and recommendations

The **secure score** turns hundreds of checks into one percentage so you can see progress at a glance.

### Key ideas
- Secure score is the points you have earned divided by the points available, shown as a percentage. A higher score means fewer open risks.
- Recommendations are grouped into **security controls**, such as "Enable MFA" or "Restrict unauthorized network access". Each control is worth a number of points.
- A control's points are earned in proportion to healthy resources. If 8 of 10 storage accounts pass, you get 80% of that control. Fixing the last two resources is what finishes it.
- Each recommendation shows its **severity** (High, Medium or Low), the affected resources, a description, and remediation steps. Resources are listed as **healthy**, **unhealthy** or **not applicable**.
- Most recommendations offer actions: **Fix** (a guided or one-click remediation), **Enforce** or **Deny** (stop new resources failing it), or **Exempt** (record that it does not apply, as a waiver or as mitigated by another control, with a reason).
- Scores update on a schedule, not instantly. After a fix, wait for the next assessment before you judge the result.
- In AWS Security Hub, each **finding** has a severity label (Critical, High, Medium, Low, Informational), a compliance status (Passed or Failed), and a workflow status (New, Notified, Suppressed or Resolved). Each enabled standard also has a security score.

### In practice
- In the Azure portal, open **Microsoft Defender for Cloud**, then **Recommendations**. Group by control, and sort by severity.
- Read the score and the open assessments from the CLI:

```bash
az security secure-scores list --output table
az security assessment list --query "[?status.code=='Unhealthy'].{name:displayName, resource:resourceDetails.Id}" --output table
```

- Query across many subscriptions with Azure Resource Graph:

```bash
az graph query -q "securityresources | where type == 'microsoft.security/assessments' | extend status = tostring(properties.status.code) | where status == 'Unhealthy' | summarize count() by tostring(properties.displayName) | order by count_ desc"
```

- Pull the failed critical findings in AWS:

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

### Key terms
- **Secure score**: a percentage that summarises how many security checks pass.
- **Security control**: a group of related recommendations worth a set number of points.
- **Recommendation**: a specific action to improve security.
- **Finding**: in AWS Security Hub, a record of a check result for one resource.

## Lesson 3: Prioritizing findings

You will never have time to fix everything at once. Prioritising means fixing what lowers the most risk for the least effort first.

### Key ideas
- Rank each item by **risk** (how bad if exploited) and **effort** (how long and how disruptive to fix).
- Raise risk when the resource is **internet-facing**, holds **sensitive data**, has **broad permissions**, or is in **production**. A public storage account holding customer exports beats a public test account holding nothing.
- Defender CSPM's **attack path analysis** shows chains, such as an internet-facing VM with a high-privilege identity that can reach a key vault. Breaking one link in the chain removes the whole path.
- **Quick wins** are high value and low effort, such as turning off public blob access or requiring HTTPS. Do them first.
- Some fixes can break things: closing a port or enforcing a minimum TLS version can cut off a working application. Check who uses the resource, test in non-production, and plan a change window (module 59).
- Some items need a decision, not a technician: an exemption, a budget, or a design change. Send these to the resource owner with a clear explanation.

### In practice
- Build a simple ranking table:

| Recommendation | Severity | Exposure | Effort | Order |
|---|---|---|---|---|
| Storage allows public blob access | High | Internet | Low | 1 |
| Management ports open to the internet | High | Internet | Medium | 2 |
| MFA not enforced for admins | High | Identity | Medium | 3 |
| Diagnostic logs not enabled | Medium | Internal | Low | 4 |
| Tags missing | Low | Internal | Low | 5 |

- Group by owner so each team gets one list instead of fifty alerts.
- Record the reason for each ranking in a note. When someone asks why their item is last, you have an answer.

### Common mistakes
- Sorting only by severity and ignoring whether the resource is exposed.
- Sorting only by effort and fixing easy low-value items first.
- Fixing production directly without checking what depends on it.
- Leaving out the owner, so findings sit with the security team forever.

### Key terms
- **Attack path**: a chain of weaknesses that together let an attacker reach something valuable.
- **Quick win**: a fix with high risk reduction and low effort.
- **Blast radius**: how much is affected if a resource is compromised or a change goes wrong.
- **Remediation**: the action that fixes a finding.

## Lesson 4: Fixing common misconfigurations

A handful of misconfigurations account for most findings. Learn the fix for each.

### Key ideas
- **Public storage**: block anonymous access and require encrypted transfer. In AWS, use S3 Block Public Access.
- **Open management ports**: RDP (3389) and SSH (22) should not be reachable from the internet. Use Azure Bastion or just-in-time VM access (module 15), and in AWS use Systems Manager Session Manager.
- **Weak identity**: require MFA for all administrators with Conditional Access or security defaults (module 13), and remove permanent owner roles that nobody uses.
- **Missing logging**: send diagnostic logs to a Log Analytics workspace, and in AWS turn on CloudTrail (modules 47 and 49).
- **No protection for secrets**: turn on soft delete and purge protection for Key Vault (module 61).
- Prefer fixing the cause. If a template or pipeline creates the problem, change it, or the finding will return. Use Azure Policy `Deny` (module 57) to stop it at creation.
- Record each change. Know the old value so you can reverse it.

### In practice
- Block public blob access and require HTTPS and TLS 1.2 on a storage account:

```bash
az storage account update --name stappdata01 --resource-group rg-prod \
  --allow-blob-public-access false \
  --https-only true \
  --min-tls-version TLS1_2
```

- Find and remove an NSG rule that opens RDP to everyone:

```bash
az network nsg rule list --resource-group rg-prod --nsg-name nsg-web --output table
az network nsg rule delete --resource-group rg-prod --nsg-name nsg-web --name allow-rdp-any
```

- Protect a Key Vault from permanent deletion:

```bash
az keyvault update --name kv-app-prod --resource-group rg-prod --enable-purge-protection true
```

- The AWS equivalents: block public access for an S3 bucket, and turn on a multi-region CloudTrail trail:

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

### Key terms
- **Block Public Access**: an S3 setting that overrides any rule that would make data public.
- **Just-in-time access**: opening a management port for a named person for a limited time.
- **Purge protection**: a Key Vault setting that stops deleted vaults and secrets being permanently removed before the retention period ends.
- **Remediation task**: an automated fix applied to many non-compliant resources.

## Lesson 5: Tracking progress

Fixing findings is worth little if nobody can see it. Tracking turns one clean-up into a continuous process.

### Key ideas
- Record the **baseline** (score, number of High findings) before you change anything, then record again after each round.
- Look at trends, not single numbers. Scores can fall when new resources are created or a benchmark is updated, so a drop is not always a failure.
- Defender for Cloud keeps score history, and you can **continuously export** recommendations and secure score to a Log Analytics workspace or Event Hub to chart them over time.
- Defender CSPM **governance rules** assign recommendations to owners with due dates and send reminders, so work does not depend on one person's memory.
- In AWS Security Hub, use workflow status to record what happened to a finding, and suppress with a note only when the risk is accepted.
- Report in plain language: what was found, what was fixed, what remains, and what needs a decision. A manager wants the five numbers that matter, not a screenshot of every page.

### In practice
- Save the baseline to a file you can compare with later:

```bash
az security secure-scores list --output json > secure-score-baseline.json
az security assessment list --query "[?status.code=='Unhealthy'].displayName" --output tsv | sort | uniq -c | sort -rn > open-findings-before.txt
```

- Suppress an AWS finding you have accepted, with a reason:

```bash
aws securityhub batch-update-findings \
  --finding-identifiers Id=<finding-id>,ProductArn=<product-arn> \
  --workflow Status=SUPPRESSED \
  --note Text="Accepted: public marketing site, no private data. Review 2027-06",UpdatedBy=cloud-admin
```

- A short closing note:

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

### Key terms
- **Baseline**: the starting measurement you compare progress against.
- **Continuous export**: automatically sending recommendations and score data to a workspace or hub.
- **Governance rule**: a Defender CSPM rule that assigns recommendations to owners with deadlines.
- **Risk acceptance**: a recorded decision to leave a finding open, with a reason and an owner.

## Lesson 6: Attack-path analysis and the cloud security explorer

A long list of recommendations treats every finding as a separate problem. Attackers do not: they chain a weakness at the internet edge to a weakness inside to reach something valuable. Attack-path analysis shows those chains, so you fix the finding that breaks the most of them first.

### Key ideas
- Defender for Cloud builds a **cloud security graph**: resources, identities, network exposure, vulnerabilities and permissions as nodes, with the relationships between them as edges. It is part of the **Defender CSPM** plan, which is a paid plan on top of the free foundational CSPM features (secure score and basic recommendations).
- An **attack path** is a route through that graph from an entry point, usually something exposed to the internet, to a high-value target such as a database or a Key Vault holding secrets. Each path shows the steps and the recommendations behind them.
- Paths carry a risk level. A path that links an internet-exposed VM, a known vulnerability, a managed identity with broad permissions and a sensitive data store ranks above a lone medium-severity finding.
- **Fixing one recommendation on a path can break the path.** Closing the open management port, patching the vulnerability or narrowing the identity's role each removes a link. Work from the paths, not from the raw list.
- The **cloud security explorer** lets you query the same graph yourself. You pick a resource type, add conditions such as "has high severity vulnerabilities" or "is exposed to the internet", and add connections such as "can authenticate as" or "has permissions to". Prebuilt query templates cover common questions.
- The graph can also cover AWS and GCP accounts once they are connected to Defender for Cloud with a connector, so one view spans the clouds you run.
- The graph is only as complete as your onboarding. Resources in subscriptions that are not covered by the plan will not appear in paths.

### In practice
- In the portal, open **Defender for Cloud**, then **Recommendations**, and switch to the **Attack path** view (the exact tab names change over time, so look for "Attack path"). Open the highest-risk path and read it from the entry point to the target.
- Under each step, open the linked recommendation and fix the one that is cheapest and removes the most risk. Then check that the path disappears after the next analysis cycle. It does not vanish instantly, because the graph refreshes on a schedule.
- In **Cloud Security Explorer**, build a question such as "virtual machines that are exposed to the internet and have high severity vulnerabilities". Save the query, or use the matching template, and run it weekly.
- The raw recommendations behind paths are ordinary assessments, so the earlier tracking commands still work. You can list the unhealthy ones with Azure Resource Graph:

```bash
az graph query -q "securityresources | where type == 'microsoft.security/assessments' | where properties.status.code == 'Unhealthy' | project name, display = properties.displayName" --output table
```

- On AWS, the same thinking applies with different tools: look for a public instance, an overly broad instance role and a sensitive bucket in the same chain, then remove one link.

### Common mistakes
- Treating the attack-path count as a score to drive to zero by suppressing paths instead of fixing recommendations.
- Fixing every low-risk finding first because it is quick, while a path to production data stays open.
- Assuming the free tier shows attack paths. They need Defender CSPM, so check the plan before promising them in a report.
- Forgetting that a fix does not show up straight away, and reopening the same ticket.
- Running a query in the explorer once and never saving it, so the same question is rebuilt by hand each month.

### Key terms
- **Attack path**: a chain of linked weaknesses from an exposed entry point to a valuable target.
- **Cloud security graph**: the relationship map of resources, identities, exposure and findings that Defender CSPM builds.
- **Cloud security explorer**: a query builder over the cloud security graph.
- **Defender CSPM**: the paid Defender for Cloud plan that adds attack-path analysis, the explorer and governance rules.
