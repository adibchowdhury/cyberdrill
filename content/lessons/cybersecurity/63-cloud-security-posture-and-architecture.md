# Module 63: Cloud Security Posture and Architecture

Module 61 introduced common cloud misconfigurations and posture management, and module 62 covered cloud identity and logging. This module is about building security in before and while teams use the cloud, so fewer problems exist to find. You will learn what cloud security posture tools report, how to turn written rules into policy as code, how a secure landing zone sets guardrails for every new account, how to scan infrastructure-as-code templates before they are deployed, and how cross-account trust can be abused through the confused deputy problem. Examples are defensive, use invented names and the documentation account ID `111122223333`, and apply only to cloud accounts you are authorised to manage.

## Lesson 1: CSPM and CNAPP: what they find

Brightwater Logistics, a made-up freight company, has grown to eleven cloud accounts and subscriptions in two years. Nobody can say with confidence which storage is public, which databases are encrypted or which administrators have no multi-factor sign-in, because the answer changes every time a developer clicks something in a console. This lesson explains the tools built for that problem: what they read, what they report, why a raw list of findings is not enough, and how to run them so the findings get fixed. By the end you should be able to read a posture finding, judge how urgent it is and say who should fix it.

### Why cloud settings need continuous checking

In a traditional office, a firewall change went through a change process and happened a few times a month. In the cloud every setting is an API call, and teams make hundreds of them a day: a storage container is created, a security group is opened for a quick test, a database is restored from a snapshot with different defaults. Any of these can leave something exposed. People cannot review that by hand, and a yearly audit finds problems long after they started. The fix is software that reads the configuration over and over and compares it with rules.

### What CSPM reads and reports

**Cloud security posture management (CSPM)** tools connect to your cloud accounts through the provider's read-only APIs. They list resources and their settings, compare each setting with a set of rules, and report where it is wrong. The rules usually come from the CIS Benchmarks, which are consensus configuration guides for AWS, Azure and Google Cloud, or from a regulation's requirements, or from your own policy. Microsoft Defender for Cloud, AWS Security Hub and Google Security Command Center are provider-built examples, and many commercial products do the same across several clouds.

The typical findings are the misconfigurations from module 61: storage open to the internet, security groups that allow `0.0.0.0/0` (meaning any address) to reach management ports such as SSH or RDP, unencrypted disks and databases, logging switched off, access keys that are old or unused, administrators without multi-factor authentication (MFA), and roles that allow `*` (everything). A finding is a statement that a resource differs from a rule. A resource that moves away from its approved setting over time is said to have **drifted**.

### From CSPM to CNAPP

A **cloud-native application protection platform (CNAPP)** bundles CSPM with other checks that share one view of your estate: protection for the virtual machines and containers that run workloads, scanning of container images for known vulnerabilities, **infrastructure-as-code (IaC) scanning** of templates before they are deployed (Lesson 4), and **cloud infrastructure entitlement management (CIEM)**, which analyses who is allowed to do what and highlights permissions that are never used. The reason for combining them is context, which the next section explains. Without it, the same team receives one list from the posture tool, another from the image scanner and a third from the permissions analyser, and has to work out by hand which of them describe the same weak spot.

### Findings need context to be ranked

Suppose Brightwater's tool reports two public things. One is a storage container holding a folder of test images. The other is a database that is reachable from the internet, holds customer records, and sits on a server whose attached role has administrator rights across the account. Both are "public", but the second is a far greater danger, because an attacker who reaches it can also steal the role's credentials and move through the account. Good tools show that **attack path** by joining the exposure, the data sensitivity and the permissions into one picture, so you can fix the path rather than three separate lines on a list.

Rank findings by asking: can it be reached from the internet, what data or privileges are behind it, and how easy is the abuse? Then assign each finding an owner, a severity and a due date, exactly as module 47 did for vulnerabilities. A finding with no owner is not a finding, it is a log line.

### Detective, not preventive

A posture tool tells you after something is wrong. It does not stop the storage being made public on Tuesday morning; it tells you on Tuesday afternoon, if it scans that often. That is a detective control. Lessons 2 to 4 add preventive controls, which block the mistake, and proactive ones, which catch it in a template. A mature set-up uses all three: prevent what you can, check before deployment, and detect what slips through. The posture tool is also the safety net that shows how well the other two are working, because every finding it reports is something they missed.

### In practice

Connect every account or subscription to the posture tool, especially old, test and acquired ones. Unconnected accounts are the blind spot attackers look for. Begin with the provider's built-in benchmark and a short list of high-risk findings, fix those, and only then turn on more rules; enabling hundreds at once buries the team in alerts nobody reads. Send each finding to its owner through resource tags such as `owner` and `environment`, and record any accepted risk in writing with an expiry date, as you would for an unpatched server.

A finding usually looks like this:

```text
Finding:   Storage account allows public blob access
Resource:  stappdata01 (subscription: app-prod)
Severity:  High   Owner tag: payments-team   Data tag: customer
Fix:       Disable public access; use private endpoint; re-scan
```

Read it from the top: what is wrong, where, how bad and who owns it, then the fix and the step that proves the fix worked, which is the re-scan.

### Common mistakes

- Treating a clean score as proof of safety. A score only measures the rules that are switched on.
- Switching on every rule on day one and creating thousands of alerts nobody reads.
- Fixing findings by hand in the console. The next deployment brings the problem back (see Lesson 4).
- Forgetting accounts that were created outside the normal process.

### Key ideas

- CSPM reads cloud configuration through provider APIs and compares it with rules such as the CIS Benchmarks.
- A CNAPP adds workload protection, image and IaC scanning and entitlement analysis to the same view.
- Rank findings by exposure, data and permissions, and show the attack path rather than single findings.
- Posture tools detect after the fact. Every finding needs an owner, severity and due date.

### Key terms

- **CSPM**: continuous checking of cloud configuration against rules.
- **CNAPP**: a platform that joins posture, workload, IaC and entitlement checks.
- **CIEM**: finding and reducing excessive cloud permissions.
- **Drift**: a resource changing away from its approved configuration.

## Lesson 2: Policy as code with Azure Policy, SCPs and OPA

Brightwater's security lead wrote a rule in a wiki: "Never create a storage container that allows public access." Within a month a developer, in a hurry, created one anyway, because the wiki is advice and the cloud console does what it is told. A rule that lives in a document depends on everyone remembering it. A rule written as code can be enforced by the platform. This lesson shows three common tools for that, Azure Policy, AWS service control policies and Open Policy Agent, and how to introduce them without breaking people's work.

### What policy as code means

**Policy as code** means security rules are written in a machine-readable form, stored in version control, reviewed like any other change and applied automatically. You gain three things: the rule is enforced the same way everywhere, the history shows who changed it and why, and a new rule can be tested before it takes effect. The wiki rule at Brightwater becomes a few lines that the platform checks on every request, whether the person making it has read the wiki or not. The three tools below differ in where they act: inside Azure, across AWS accounts, and in the build pipeline.

### Azure Policy: evaluating resources

**Azure Policy** checks Azure resources against rules and then applies an **effect** that decides what happens on a match. `Audit` records that the resource is non-compliant and allows it. `Deny` blocks the request that would create or change the resource. `Modify` and `Append` change properties on the request, for example adding a required tag. `DeployIfNotExists` creates something that is missing, such as diagnostic logging, after the resource exists. Microsoft's documentation also lists related effects such as `AuditIfNotExists` and `Disabled`.

A single rule is called a policy definition. Related definitions are grouped into an **initiative**, for example "the CIS benchmark". You assign a definition or initiative at a scope, which is a management group, a subscription or a resource group, and the assignment is inherited by everything below. Each assignment is evaluated separately, so when several apply, the result is the most restrictive combination: a resource blocked by any `Deny` is blocked. That also means a policy assigned high in the hierarchy cannot be overridden by a team that owns a resource group lower down, except through a recorded exemption.

### AWS service control policies: setting the ceiling

AWS organises accounts into an organisation with organisational units (OUs). A **service control policy (SCP)** attached to the organisation, an OU or an account sets the **maximum** permissions that identities in the affected member accounts can ever have. An SCP never grants anything. For an action to succeed, the identity's own IAM policy must allow it and no SCP above it may block it. If an SCP denies an action, not even an account administrator or the account's root user can allow it again. Two limits matter: SCPs do not apply to the organisation's management account, and they do not restrict service-linked roles. That is why you keep the management account nearly empty and tightly controlled.

### Open Policy Agent: checking anything that is data

**Open Policy Agent (OPA)** is a general policy engine that is not tied to one cloud. Rules are written in a language called **Rego**, and can examine anything expressed as JSON: a Terraform plan, a Kubernetes manifest, the body of an API request. **Conftest** is a command that runs Rego rules against configuration files, which makes it easy to put in a build pipeline. OPA fits where you need one policy language across several tools, and it acts before deployment, so it is a proactive control rather than a runtime one.

### Rolling policy out safely

The most common way to fail with policy as code is to start with `Deny`. Legitimate work stops, people complain, and the policy gets switched off. Instead, assign it with `Audit` first, read the compliance report to see what would have been blocked, fix or exempt those resources, announce a date, and only then switch to `Deny`. AWS gives the same advice for SCPs: do not attach an untested SCP to the organisation root; move test accounts into an OU, attach it there and watch what breaks. Give teams a documented way to request an exemption with an owner and an end date. Treat each rule as a product with users: write down what it blocks and why, so that a developer who sees a denial message knows what to change instead of opening a ticket.

Common guardrails worth writing first are: allowed regions only, no public storage, encryption required, no internet-facing management ports, mandatory tags, and logging that cannot be turned off.

### In practice

This SCP stops anyone in the member accounts from switching off the audit trail or taking the account out of the organisation. It has one statement with an `Effect` of `Deny`, the three `Action` values it blocks, and `Resource` set to `*` to cover everything:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProtectLoggingAndOrganization",
      "Effect": "Deny",
      "Action": [
        "cloudtrail:StopLogging",
        "cloudtrail:DeleteTrail",
        "organizations:LeaveOrganization"
      ],
      "Resource": "*"
    }
  ]
}
```

This Rego rule, run with Conftest, fails a Terraform plan if a security group rule opens SSH (port 22) to the whole internet. It looks at every planned change of the right type, tests the port range and the address range, and builds an error message naming the offending resource:

```rego
package main

deny contains msg if {
  some rc in input.resource_changes
  rc.type == "aws_security_group_rule"
  rc.change.after.type == "ingress"
  rc.change.after.from_port <= 22
  rc.change.after.to_port >= 22
  "0.0.0.0/0" in rc.change.after.cidr_blocks
  msg := sprintf("%s opens SSH to the internet", [rc.address])
}
```

An Azure Policy rule is JSON with an `if` condition describing the resource and a `then` block naming the effect. Test any new rule with the `Audit` effect first and read the compliance report.

### Common mistakes

- Assuming an SCP grants access. It only limits; identities still need their own allow permissions.
- Writing a Deny policy without an exemption process, so teams ask for it to be removed.
- Keeping policies only in the console, with no history of who changed what and why.
- Applying policy to the management account or subscription and locking out the administrators who must fix it. Keep a tested break-glass path (module 62).

### Key ideas

- Policy as code makes security rules enforceable, versioned and reviewable.
- Azure Policy evaluates resources and applies effects such as Audit, Deny, Modify and DeployIfNotExists, inherited down a scope.
- SCPs set the maximum permissions for member accounts and never grant access.
- OPA with Rego checks any JSON-shaped data, such as a Terraform plan, before deployment. Start with Audit, then enforce.

### Key terms

- **Policy as code**: security rules written as reviewed, version-controlled code.
- **Azure Policy effect**: the action a policy takes, such as Audit or Deny.
- **SCP**: an AWS Organizations policy that limits the maximum permissions of member accounts.
- **Rego**: the policy language used by Open Policy Agent.

## Lesson 3: Secure landing zones and guardrails

The cheapest time to secure a cloud account is before anyone has deployed anything in it. At Brightwater, each new team used to ask for an account, receive an empty one with default settings, and build everything themselves. Every account ended up with a slightly different network, different logging and different administrators, and the security team had eleven things to learn. A landing zone replaces that with one tested starting point. This lesson explains what a landing zone contains, how guardrails work inside it, and how to check that a new account is safe before a team moves in.

### What a landing zone is

A **landing zone** is a pre-built, secured environment into which new accounts (AWS) or subscriptions (Azure) are placed. It fixes the structure, identity, network, logging and policy in advance, so every team starts from the same safe baseline and does not have to design it. Microsoft publishes the Azure landing zone reference architecture, and AWS Control Tower is a service that sets up and governs a multi-account AWS environment in a similar way. You can also build your own from templates.

### Structure: grouping accounts by purpose

The first decision is how to arrange the accounts. Azure uses **management groups** and AWS uses **organisational units (OUs)**: containers that hold accounts and that policy can be attached to. A typical layout has separate groups for production, development, sandbox and the platform accounts that hold shared services. The purpose is that rules can differ. A sandbox may allow experiments but be cut off from company data, while production demands approved changes only. Because policy is inherited downwards (Lesson 2), a rule set once at the top applies everywhere below.

### Guardrails: preventive, detective and proactive

A **guardrail** is an automatic rule that keeps teams inside safe limits without a person checking each change. There are three kinds. **Preventive** guardrails stop the action, such as an SCP or an Azure Policy `Deny`. **Detective** guardrails report it afterwards, such as an AWS Config rule, an Azure Policy `Audit` or your CSPM tool. **Proactive** guardrails check a template before it is deployed, which is the subject of Lesson 4. Use preventive guardrails for the few things that must never happen, such as turning off logging, and detective ones for things where occasional exceptions are reasonable. Too many preventive rules make teams work around them, while too many detective ones produce reports nobody has time to act on, so choose each rule's kind by asking how bad one occurrence would be.

### The baseline every account gets

A sound baseline includes the following, each tied to something you met earlier. A **central logging account** receives the audit logs from every other account; member accounts can write to it but cannot change or delete what is there. Audit logging is switched on everywhere, and administrators sign in through the organisation's identity provider with MFA (module 62). The network design starts with no direct internet access, and public subnets appear only after a request is approved (module 22). Encryption is on by default, and keys are managed as in module 60. Budget alerts and mandatory tags let you spot unknown or abandoned resources. Finally there is a documented way to request an exception.

### Separation limits the blast radius

Keep the accounts that run workloads apart from those that hold logs, backups and security tooling. If an attacker takes over a workload account, they should not be able to delete the logs that record what they did, or the backups that would let you recover. This separation is one of the biggest reasons to use several accounts rather than one large one. At Brightwater the log archive account has almost no users at all: the only way in is a small, monitored administrator group, and the only thing other accounts may do there is add new log files. An intruder who becomes an administrator of a workload account therefore cannot tidy up behind them, and the investigation (module 66) still has a trustworthy record to read.

### What a landing zone does not do

A landing zone gives a safe place to start. It does not harden each team's applications, design their permissions or watch their traffic. Those remain the job of the team and the security team. It also ages: new cloud services appear, and a baseline built two years ago will not cover them unless someone keeps updating it. Assign an owner for the landing zone, review it whenever the provider launches a service your teams start to use, and measure how many accounts still match the baseline. Accounts that were created before the landing zone existed are the usual gap, so bring them in deliberately instead of leaving them as exceptions.

### In practice

Before a team onboards to a new account, check the following:

1. The account is in the correct group and inherits the policy set for its environment.
2. Logs flow to the central account and alerts are connected to the security team.
3. Administrators sign in through the organisation's identity provider, not local users with long-lived keys.
4. The default network has no public subnets until a request is approved.
5. Budget and tag rules are on, so unknown resources can be spotted.
6. Backups and key management are set up (module 60).

Create accounts with automation, using templates and a pipeline, not by hand. An account made from a template can be rebuilt, and can be compared against the template to detect drift.

### Common mistakes

- Building the landing zone once and never updating it. New services appear and the baseline falls behind.
- Giving every team an owner role on its own account so that guardrails are the only control. Use least privilege as well.
- Leaving a "sandbox" with no guardrails but connected to the corporate network.
- Making exceptions permanent. Each exception should have an owner and an end date.

### Key ideas

- A landing zone is a pre-secured structure and baseline into which new accounts are placed.
- Management groups or OUs let policy differ by environment and be inherited.
- Guardrails are preventive, detective or proactive; use each where it fits.
- Keep logs, backups and security tooling in separate accounts, and keep the landing zone up to date.

### Key terms

- **Landing zone**: a pre-secured structure into which new cloud accounts are placed.
- **Guardrail**: an automatic rule that prevents, detects or checks a risky action.
- **Preventive and detective controls**: controls that stop a problem and controls that report it.
- **Management group / organisational unit**: a container used to apply policy to many accounts.

## Lesson 4: Infrastructure-as-code scanning

Brightwater's developers no longer click through the console. They describe their servers, networks and permissions in text files, and a pipeline builds the real thing from those files. That is good news for security, because a text file can be checked before anything exists. This lesson explains infrastructure as code, what a scanner looks for, where to run it so it actually protects you, and the limits that remain, using a storage bucket that is public by mistake as the running example.

### What infrastructure as code is

**Infrastructure as code (IaC)** means describing cloud resources in files instead of building them by hand. Terraform, AWS CloudFormation, Azure Bicep and Kubernetes manifests are common formats. You write that a storage bucket should exist with certain settings, and the tool creates it. Because the same file gives the same result every time, environments can be rebuilt, compared and reviewed in a pull request like any other code. It also means one risky line, copied into ten projects, creates ten risky buckets.

### What an IaC scanner checks

**IaC scanning** reads those files, or the plan a tool produces from them, and compares each resource with security rules. It flags public storage, security groups open to the world, missing encryption, wildcard (`*`) permissions and hard-coded secrets. It never touches the cloud account, so it is safe to run anywhere and finds problems before anything is exposed. This is called **shift left**: moving the check earlier in the build process, where a fix costs a one-line edit instead of an incident. The same idea applies to the other checks in this module: the earlier a rule runs, the less it costs to obey it.

Common scanners are Checkov, Trivy (whose configuration scanner has taken over from the older tfsec project), KICS and policy checks written for OPA and Conftest (Lesson 2). Many CSPM products include one too, so the same rules apply before and after deployment.

### Scan in two places

Scan once where the developer works, either in their editor or on the pull request, so feedback arrives in minutes while the change is fresh. Then scan again in the **deployment pipeline** as an enforced gate that fails the build when it finds high-severity problems. The second scan matters more than the first: a check a developer can skip is only a suggestion. A pipeline gate is a check that must pass before deployment continues. Put the gate on the branch that deploys to production, and protect that branch so nobody can merge without the check passing.

### A pipeline run, step by step

Walk through what happens when a Brightwater developer changes the bucket file. She pushes a branch and opens a pull request. The pipeline starts, checks out the code and runs the scanner on the changed directory. If the scanner finds the public ACL, it prints the rule that failed, the file and the line, and exits with an error, so the pipeline stops and the pull request shows a red mark. She changes the file, pushes again, and the scan passes. Only then can a reviewer approve and the deployment job run. The developer learned about the mistake in a few minutes, from a message that names the rule, and no public bucket ever existed.

### Handling findings without drowning

A new scanner often reports hundreds of findings on old code. Do not switch the gate on for everything on the first day. Start by blocking only the high-severity rules on new and changed code, and list the old findings as work to burn down by owner and date. When a finding is a real exception, suppress that one check on that one resource with a short comment saying why, who approved it and when to look again. Suppressions kept in the code are visible in review, which a switch hidden in the scanner's settings is not.

### Scan the plan, not only the code

Terraform code can contain variables, modules and conditions, so the values that will really be used are only known when you run `terraform plan`. A scanner that reads only the source can miss a bucket whose public setting arrives from a variable. Where your scanner supports it, scan the plan output as well. Also scan the repository for **secrets** such as access keys (module 54), and check that modules and providers are pinned to known versions and come from sources you trust, because an unverified module is a supply-chain risk.

### The limits of scanning

Scanning code does not replace runtime checks. After deployment, someone can still change a resource in the console, which is **drift**, and the posture tool from Lesson 1 is what catches that. Scanning also depends on the rules: it finds only what its rules describe. And it only works on resources that go through the pipeline, so deployments done by hand outside it bypass every check. Combine scanning with a policy that prevents hand-made changes in production, so the pipeline is the only door.

### In practice

Here is the risky Terraform for a bucket of reports, and the scanner would flag it for a public access control list (ACL), no encryption and no versioning:

```hcl
# Flagged: public ACL, no encryption, no versioning
resource "aws_s3_bucket" "reports" {
  bucket = "corp-example-reports"
  acl    = "public-read"
}
```

The fixed version keeps the bucket private, blocks public access at the bucket level, encrypts with a KMS key and keeps old versions of objects so deletions can be undone:

```hcl
# Fixed: private, public access blocked, encrypted, versioned
resource "aws_s3_bucket" "reports" {
  bucket = "corp-example-reports"
}

resource "aws_s3_bucket_public_access_block" "reports" {
  bucket                  = aws_s3_bucket.reports.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "reports" {
  bucket = aws_s3_bucket.reports.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "aws:kms" }
  }
}

resource "aws_s3_bucket_versioning" "reports" {
  bucket = aws_s3_bucket.reports.id
  versioning_configuration { status = "Enabled" }
}
```

Run the scanners from the command line or from the pipeline. The first command checks a Terraform directory and prints a compact result. The second scans configuration files and only reports high and critical findings:

```bash
checkov -d ./infra --framework terraform --compact
trivy config ./infra --severity HIGH,CRITICAL --exit-code 1
```

`--exit-code 1` makes Trivy return an error status when it finds problems, and a pipeline treats an error status as a failed step, so the deployment stops. Tune the rule set to your environment, mark accepted risks with a comment explaining why, and review those suppressions regularly.

### Common mistakes

- Running a scanner but not blocking on the results.
- Suppressing noisy checks globally instead of fixing or documenting each one.
- Scanning only the code, not the Terraform plan, which shows the values that will really be used.
- Letting teams deploy by hand outside the pipeline, which bypasses the checks.

### Key ideas

- IaC describes infrastructure in version-controlled files, so it can be reviewed and scanned before deployment.
- Scanners flag public access, open ports, missing encryption, wildcards and secrets.
- Scan early for fast feedback and again in the pipeline as an enforced gate.
- Scanning does not catch drift or hand-made changes, so keep the posture tool and block manual deployment.

### Key terms

- **IaC**: defining infrastructure in version-controlled files.
- **IaC scanning**: checking those files for risky settings before deployment.
- **Shift left**: finding problems earlier in the build process.
- **Pipeline gate**: a check that must pass before deployment continues.

## Lesson 5: Cross-account access and the confused deputy problem

Brightwater hires CostWatch, a made-up company that analyses cloud bills. To do its job, CostWatch needs to read some data in Brightwater's AWS account, so Brightwater creates a role that CostWatch's own account is allowed to use. That is normal and useful, and it is also a place where trust can be abused without anyone stealing a password. This lesson explains how cross-account access works, how a trusted service can be tricked into acting for the wrong party, and the specific settings that prevent it.

### How one account lets another in

In AWS, a **role** is an identity that is not tied to a person and that can be **assumed**, meaning a caller temporarily receives its permissions. Cross-account access means a principal in one account assumes a role in another. Two policies decide the outcome. The role's **trust policy** says who may assume it, for example "principals from CostWatch's account". The role's permissions policy says what the role can do once assumed, for example "read billing data". Both have to be right, and they fail in different ways: a wrong trust policy lets the wrong party in, and a wrong permissions policy lets the right party do too much. A trust policy that names the right party but a permissions policy that allows everything makes the vendor, and anyone who can misuse the vendor, an administrator.

### The confused deputy problem

A **confused deputy** is a party that has legitimate access and is tricked into using it for someone who should not have it. Follow the story. Brightwater gives CostWatch the role's name (its ARN). CostWatch serves many customers and assumes roles in their accounts on request. Another customer, Rival Co, learns or guesses Brightwater's role ARN, which is not secret, and enters it into CostWatch's website as if it were their own. CostWatch's service now assumes the Brightwater role and returns Brightwater's data to Rival Co. Nobody broke in. The trust policy said "CostWatch may assume this role", and CostWatch did.

The same pattern appears between AWS services. AWS CloudTrail can be configured to write logs into a storage bucket in another account. If the bucket's policy trusts the CloudTrail service with no conditions, an actor in a different account who knows the bucket's name can make CloudTrail write into it, because the policy trusts the service, not the person who set it up.

### The defence for third parties: the external ID

AWS's answer for vendors is the **external ID**, an identifier placed in the trust policy as a condition. The vendor generates a unique value for each customer, gives it to the customer and must include it whenever it assumes that customer's role. AWS documents two properties that make it work: it must be unique among the vendor's customers, and it is controlled by the vendor, not chosen by the customer. In the story, Brightwater's role requires the value that CostWatch assigned to Brightwater. When Rival Co asks CostWatch to use Brightwater's role, CostWatch supplies Rival Co's value, the condition does not match, and the request fails. Rival Co cannot change what CostWatch sends. The vendor must also do its part: a vendor that lets customers type their own external ID, or reuses one value for everyone, has rebuilt the hole.

Note what the external ID is not. AWS does not treat it as a password, and it does not replace careful permissions. It solves one specific problem, the confused deputy.

### The defence for AWS services: source conditions

When an AWS service acts on your behalf, use the global condition keys `aws:SourceArn` and `aws:SourceAccount` in the resource's policy, and AWS also offers `aws:SourceOrgID` and `aws:SourceOrgPaths`. They let the policy say "allow CloudTrail, but only when it is acting for this trail or this account". The service includes that information in its request, so an actor in another account cannot borrow the permission. AWS recommends using these keys whenever a service principal is granted access to your resource. For CloudTrail writing to a central bucket, the bucket policy should allow the service only when `aws:SourceAccount` or `aws:SourceArn` matches the trail you expect, so a trail set up by a stranger who knows the bucket name is refused.

### Other weak trust patterns

Look out for a trust policy that names a whole outside account (`:root`) when one specific role would do, a wildcard `"*"` principal, a role with far more permissions than its job needs, and trusts left behind after a project ends or a vendor contract is cancelled. Azure and Microsoft Entra have equivalents, such as multi-tenant applications with consent, guest access, Azure Lighthouse delegations and service principals. The review questions are the same: who is trusted, what can they do, and can anyone else use that trust?

### In practice

This trust policy lets a vendor account assume a role only when it presents the agreed external ID. The account ID is a documentation example standing in for the vendor's account:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
    "Action": "sts:AssumeRole",
    "Condition": { "StringEquals": { "sts:ExternalId": "7d3f-example-unique-id" } }
  }]
}
```

`Principal` names who is trusted, `Action` is the assume-role call, and the `Condition` block requires the external ID.

Review cross-account trust regularly:

1. List roles and read each trust policy. AWS IAM Access Analyzer reports roles shared with outside principals.
2. For each outside trust, confirm a named owner, a business reason and a condition (external ID, source ARN, or a specific role instead of the whole account).
3. Remove trusts for finished projects and former vendors.
4. In the audit log, search `AssumeRole` events from unfamiliar accounts (module 62) and alert on them.
5. Make sure the permission policy follows least privilege (module 62), so a misused trust has a small blast radius.

### Common mistakes

- Using the same external ID for all customers, or letting customers choose their own, so it no longer proves anything.
- Believing the external ID is a password. It prevents confused deputy; it is not a replacement for tight permissions.
- Trusting an entire partner account when one named role would do.
- Leaving trusts in place after offboarding a vendor or merging accounts.

### Key ideas

- Cross-account access works through a role with a trust policy (who may assume it) and a permissions policy (what it can do).
- A confused deputy is a trusted party tricked into acting for someone else, as when a vendor uses your role for another customer.
- Third-party roles should require a vendor-generated, per-customer external ID.
- Service access should use `aws:SourceArn` and `aws:SourceAccount`, and old trusts should be reviewed and removed.

### Key terms

- **Trust policy**: the part of a role that says who may assume it.
- **Confused deputy**: a trusted service tricked into acting for the wrong party.
- **External ID**: a unique value a third party must present to assume a customer's role.
- **Cross-account access**: using a role in a different cloud account.
