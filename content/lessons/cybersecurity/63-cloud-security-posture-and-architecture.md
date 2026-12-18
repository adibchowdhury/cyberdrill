# Module 63: Cloud Security Posture and Architecture

Module 61 introduced common cloud misconfigurations and posture management, and module 62 covered cloud identity and logging. This module is about building security in before and while teams use the cloud, so fewer problems exist to find. You will learn what cloud security posture tools report, how to turn written rules into policy as code, how a secure landing zone sets guardrails for every new account, how to scan infrastructure-as-code templates before they are deployed, and how cross-account trust can be abused through the confused deputy problem. Examples are defensive, use invented names and the documentation account ID `111122223333`, and apply only to cloud accounts you are authorised to manage.

## Lesson 1: CSPM and CNAPP: what they find

Cloud settings change daily, so people cannot review them by hand. Posture tools do it continuously.

### Key ideas
- **Cloud security posture management (CSPM)** reads the configuration of your cloud accounts through provider APIs and compares it with rules, such as the CIS Benchmarks for AWS, Azure and Google Cloud, or a regulator's requirements. It reports drift and misconfiguration. Examples are Microsoft Defender for Cloud, AWS Security Hub and Google Security Command Center, and many third-party products.
- A **cloud-native application protection platform (CNAPP)** combines CSPM with other capabilities: workload protection for virtual machines and containers, **infrastructure-as-code (IaC) scanning**, vulnerability scanning of images, and **cloud infrastructure entitlement management (CIEM)**, which looks for excessive permissions.
- Typical findings: storage open to the internet, security groups open to `0.0.0.0/0` on management ports, unencrypted disks and databases, no logging, keys that are old or unused, administrators without multi-factor authentication (MFA), and roles with `*` permissions.
- Findings need **context** to be ranked. A public storage bucket with test data is lower risk than a database that is public, holds customer data and is reachable from a role with admin rights. Good tools show the combined **attack path**, not just the single finding.
- A posture tool is **detective**: it tells you after something is wrong. Lessons 2 to 4 add **preventive** controls.
- Scan results are only useful if someone owns them. Each finding needs an owner, a severity and a due date, as in vulnerability management (module 47).

### In practice
- Connect every account or subscription, including old and test ones, to the posture tool. Unconnected accounts are the blind spot.
- Start with the provider's built-in benchmark and a short list of high-risk findings. Fix those before turning on hundreds of rules.
- Route findings to the team that owns the resource through tags such as `owner` and `environment`.
- Agree exceptions in writing with an expiry date, as you would with an unpatched server.

```text
Finding:   Storage account allows public blob access
Resource:  stappdata01 (subscription: app-prod)
Severity:  High   Owner tag: payments-team   Data tag: customer
Fix:       Disable public access; use private endpoint; re-scan
```

### Common mistakes
- Treating a clean score as proof of safety. A score only measures the rules that are switched on.
- Switching on every rule on day one and creating thousands of alerts nobody reads.
- Fixing findings by hand in the console. The next deployment brings the problem back (see lesson 4).
- Forgetting accounts that were created outside the normal process.

### Key terms
- **CSPM**: continuous checking of cloud configuration against rules.
- **CNAPP**: a platform that joins posture, workload, IaC and entitlement checks.
- **CIEM**: finding and reducing excessive cloud permissions.
- **Drift**: a resource changing away from its approved configuration.

## Lesson 2: Policy as code with Azure Policy, SCPs and OPA

A rule written in a document is advice. A rule written as code can block the mistake.

### Key ideas
- **Policy as code** means security rules are written in a machine-readable form, stored in version control, reviewed like software and applied automatically.
- **Azure Policy** evaluates resources against rules and applies an **effect**. Common effects: `Audit` (record non-compliance), `Deny` (block the request), `Modify` and `Append` (change properties), and `DeployIfNotExists` (create a missing setting such as diagnostic logs). Policies are grouped into **initiatives** and assigned at a management group, subscription or resource group, and inherited downwards.
- **AWS service control policies (SCPs)** are set in AWS Organizations. They do not grant permissions: they set the **maximum** permissions that accounts in an organisational unit can ever have. If an SCP denies an action, no account administrator can allow it. SCPs do not apply to the management account.
- **Open Policy Agent (OPA)** is a general-purpose policy engine. Rules are written in a language called **Rego** and can check anything expressed as JSON, such as a Terraform plan, a Kubernetes manifest or an API request. **Conftest** runs OPA rules against configuration files in a pipeline.
- Roll out in stages: start with `Audit`, review what would break, then switch to `Deny`. Denying on day one stops legitimate work and leads to pressure to remove the policy.
- Typical guardrails: allowed regions only, no public storage, encryption required, no internet-facing management ports, mandatory tags, and logging cannot be disabled.

### In practice
An SCP that stops anyone in the member accounts from turning off the audit trail or leaving the organisation:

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

A Rego rule (run with Conftest) that fails a Terraform plan if a security group opens SSH to the world:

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

An Azure Policy rule is JSON with an `if` condition and a `then` effect. Test any new rule with the `Audit` effect first and read the compliance report.

### Common mistakes
- Assuming an SCP grants access. It only limits; identities still need their own allow permissions.
- Writing a Deny policy without an exemption process, so teams ask for it to be removed.
- Keeping policies only in the console, with no history of who changed what and why.
- Applying policy to the management account or subscription and locking out the administrators who must fix it. Keep a tested break-glass path (module 62).

### Key terms
- **Policy as code**: security rules written as reviewed, version-controlled code.
- **Azure Policy effect**: the action a policy takes, such as Audit or Deny.
- **SCP**: an AWS Organizations policy that limits the maximum permissions of member accounts.
- **Rego**: the policy language used by Open Policy Agent.

## Lesson 3: Secure landing zones and guardrails

The cheapest time to secure a cloud account is before anyone has deployed anything in it.

### Key ideas
- A **landing zone** is a pre-built, secured environment into which new accounts or subscriptions are placed. It sets the structure, identity, network, logging and policy so every team starts from the same safe baseline. Examples are the Azure landing zone reference architecture and AWS Control Tower.
- **Structure:** a hierarchy of management groups (Azure) or organisational units (AWS) lets you apply different guardrails to production, development and sandbox environments, and to the platform accounts that hold shared services.
- **Guardrails** are rules that apply automatically. **Preventive** guardrails stop an action (SCPs, Azure Policy `Deny`). **Detective** guardrails report it (AWS Config rules, Azure Policy `Audit`, CSPM). **Proactive** guardrails check a template before deployment (lesson 4).
- Core baseline: a **central logging account** that member accounts can write to but not change, audit logging switched on everywhere, MFA and strong sign-in for administrators (module 62), a network design with no direct internet access by default (module 22), default encryption, and a way to request exceptions.
- **Separation:** keep the accounts that run workloads apart from the ones that hold logs, backups and security tooling, so compromise of one workload cannot erase the evidence.
- A landing zone is only a start. Each team's own workloads still need hardening, identity design and monitoring.

### In practice
Before a team onboards to a new account, check:
1. The account is in the correct group and inherits the policy set for its environment.
2. Logs flow to the central account and alerts are connected to the security team.
3. Administrators sign in through the organisation's identity provider, not local users with long-lived keys.
4. The default network has no public subnets until a request is approved.
5. Budget and tag rules are on, so unknown resources can be spotted.
6. Backups and key management are set up (module 60).

Provision accounts with automation (templates and a pipeline), not by hand. An account created from a template can be rebuilt, and compared against the template to detect drift.

### Common mistakes
- Building the landing zone once and never updating it. New services appear and the baseline falls behind.
- Giving every team an owner role on its own account so that guardrails are the only control. Use least privilege as well.
- Leaving a "sandbox" with no guardrails but connected to the corporate network.
- Making exceptions permanent. Each exception should have an owner and an end date.

### Key terms
- **Landing zone**: a pre-secured structure into which new cloud accounts are placed.
- **Guardrail**: an automatic rule that prevents, detects or checks a risky action.
- **Preventive and detective controls**: controls that stop a problem and controls that report it.
- **Management group / organisational unit**: a container used to apply policy to many accounts.

## Lesson 4: Infrastructure-as-code scanning

If cloud resources are created from code, the code can be checked before anything exists.

### Key ideas
- **Infrastructure as code (IaC)** describes servers, networks and permissions in files, using tools such as Terraform, CloudFormation, Bicep or Kubernetes manifests. The same file produces the same result every time and can be reviewed before it runs.
- **IaC scanning** reads those files (or a Terraform plan) and flags risky settings before deployment: public storage, open security groups, missing encryption, wildcards in permissions, hard-coded secrets. This is **shift left**: finding the problem at the cheapest point.
- Common scanners include **Checkov**, **Trivy** (its configuration scanner has taken over the older tfsec project), **KICS** and policy checks with **OPA/Conftest** (lesson 2). Many CSPM products include a similar scanner.
- Scan in two places: on the developer's machine or in the pull request for fast feedback, and in the **deployment pipeline** as an enforced gate that fails the build on high-severity findings. A check that can be skipped is a suggestion.
- Scanning code does not remove the need for detective controls. A resource can still be changed in the console after deployment, which is **drift**; the posture tool from lesson 1 catches that.
- Scan also for **secrets** in the repository (module 54) and for unpinned or unverified modules, which are supply-chain risks.

### In practice
A risky Terraform snippet and its fixed version:

```hcl
# Flagged: public ACL, no encryption, no versioning
resource "aws_s3_bucket" "reports" {
  bucket = "corp-example-reports"
  acl    = "public-read"
}
```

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

Run the scanners from the command line or pipeline:

```bash
checkov -d ./infra --framework terraform --compact
trivy config ./infra --severity HIGH,CRITICAL --exit-code 1
```

`--exit-code 1` makes the pipeline fail when findings are present. Tune the rule set, mark accepted risks with a comment that explains why, and review those suppressions regularly.

### Common mistakes
- Running a scanner but not blocking on the results.
- Suppressing noisy checks globally instead of fixing or documenting each one.
- Scanning only the code, not the Terraform plan, which shows the values that will really be used.
- Letting teams deploy by hand outside the pipeline, which bypasses the checks.

### Key terms
- **IaC**: defining infrastructure in version-controlled files.
- **IaC scanning**: checking those files for risky settings before deployment.
- **Shift left**: finding problems earlier in the build process.
- **Pipeline gate**: a check that must pass before deployment continues.

## Lesson 5: Cross-account access and the confused deputy problem

Cloud accounts trust each other so that vendors and platform teams can do their jobs. That trust can be tricked into acting for the wrong party.

### Key ideas
- **Cross-account access** lets a principal in one account use a **role** in another. The role has a **trust policy** saying who may assume it, and a permissions policy saying what the role may do. Both must be right.
- The **confused deputy problem** happens when a service (the deputy) with legitimate access is tricked into using that access for someone who should not have it. A classic case is a third-party vendor whose service assumes roles in many customers' accounts: if the role's trust policy only names the vendor, another customer who knows your role's ARN might get the vendor's service to access your account.
- The standard defence for third-party access is an **external ID**: a secret-ish value, unique per customer, that the vendor must send when assuming the role. The trust policy requires it with an `sts:ExternalId` condition.
- When an AWS service acts on your behalf (for example, a storage service writing logs to your bucket), use the global condition keys **`aws:SourceArn`** and **`aws:SourceAccount`** so the service can only act for your specific resource.
- Other weak trust patterns: trusting the whole account (`:root`) when one role is needed, trusting a wildcard `"*"` principal, never reviewing old trusts after a vendor contract ends, and giving the assumed role far more permission than its job needs.
- Azure and Microsoft Entra have equivalents: multi-tenant applications and guest access, Azure Lighthouse delegations and service principals with consent. The review questions are the same: who is trusted, what can they do, and can anyone else use that trust?

### In practice
A trust policy for a vendor role that requires an external ID (the account ID is a documentation example):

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

Review cross-account trust regularly:
1. List roles and read each trust policy. AWS IAM Access Analyzer reports roles shared with outside principals.
2. For each outside trust, confirm a named owner, a business reason and a condition (external ID, source ARN, or a specific role instead of the whole account).
3. Remove trusts for finished projects and former vendors.
4. In the audit log, search `AssumeRole` events from unfamiliar accounts (module 62) and alert on them.
5. Make sure the permission policy follows least privilege (module 62), so a misused trust has a small blast radius.

### Common mistakes
- Using the same external ID for all customers, or publishing it, so it no longer proves anything.
- Believing the external ID is a password. It prevents confused deputy; it is not a replacement for tight permissions.
- Trusting an entire partner account when one named role would do.
- Leaving trusts in place after offboarding a vendor or merging accounts.

### Key terms
- **Trust policy**: the part of a role that says who may assume it.
- **Confused deputy**: a trusted service tricked into acting for the wrong party.
- **External ID**: a unique value a third party must present to assume a customer's role.
- **Cross-account access**: using a role in a different cloud account.
