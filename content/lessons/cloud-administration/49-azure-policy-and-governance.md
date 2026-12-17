# Module 49: Azure Policy and Governance

Guidelines on a wiki do not stop anyone from creating an untagged VM in the wrong region. Governance turns the rules into something the platform enforces. This module covers what governance is, how Azure Policy rules, initiatives and effects work, how to assign them and fix existing resources, how AWS does the same with Organizations SCPs and AWS Config, and how to measure compliance.

## Lesson 1: What governance means

Governance is the set of rules that keep a cloud environment safe, affordable and tidy, plus the way you enforce and check them. Without it, every team makes its own choices and the bill, the risk and the clutter grow together.

### Key ideas
- A **guardrail** limits what people can do (no resources outside approved regions). A **standard** says how things must look (every resource has an `owner` tag). Both are written down once and applied to many resources.
- Rules can be **preventive** (block the action), **detective** (report it afterwards) or **corrective** (fix it automatically). Mature setups use all three.
- Typical rules: allowed regions, allowed VM sizes, required tags, required encryption, no public storage, approved services only.
- Governance is different from access control. **RBAC** (module 11) decides who can act. **Policy** decides what can be created, whoever they are. An Owner who tries to create a resource in a blocked region is still refused.
- Rules work best when they follow the structure of the organisation. Azure organises scopes as **management group > subscription > resource group > resource** (module 3). A rule set at one level applies to everything below it.
- Governance should start gently: report first, enforce later, so you do not break teams on day one.

### In practice
- Turn each complaint into a testable rule. "Teams keep creating untagged resources in the wrong regions" becomes two rules: every resource has an `owner` tag, and resources may only be created in `uksouth` and `ukwest`.
- Decide the owner of each rule and an exception process before you enforce anything. Someone must be able to say yes to a justified exception.
- Check what already exists so you know how big the problem is:

```bash
az resource list --query "[?tags.owner==null].{name:name, group:resourceGroup, type:type, location:location}" --output table
```

### Common mistakes
- Enforcing a rule with `deny` before checking what it would break.
- Writing rules nobody owns, so exceptions pile up with no one to approve them.
- Believing RBAC alone is governance. RBAC says who, not what.
- Setting rules on each subscription by hand instead of on a higher scope.

### Key terms
- **Governance**: the rules, enforcement and reporting that keep a cloud environment under control.
- **Guardrail**: a rule that limits what can be done.
- **Preventive, detective, corrective**: block it, report it, fix it.
- **Scope**: the level a rule applies to, such as a management group or subscription.

## Lesson 2: Policies, initiatives and effects

Azure Policy checks resources against rules and decides what happens when a resource does not match.

### Key ideas
- A **policy definition** is a JSON rule with two main parts: a condition (`if`) and an **effect** (`then`). Microsoft supplies hundreds of **built-in** definitions, and you can write **custom** ones.
- The common effects:
  - `Audit`: allow the resource and mark it non-compliant.
  - `Deny`: refuse the create or update request.
  - `Append` and `Modify`: add or change properties, such as adding a tag, when the resource is created or updated.
  - `DeployIfNotExists` and `AuditIfNotExists`: look for a related resource (for example a diagnostic setting) and deploy it or report it missing.
  - `Disabled`: switch the rule off without deleting it.
- An **initiative** (also called a policy set) groups many definitions so you assign them together. Built-in initiatives include regulatory standards such as the Microsoft cloud security benchmark (formerly the Azure Security Benchmark).
- **Parameters** make a definition reusable: the same "Allowed locations" rule can take a different list for each assignment.
- Built-in definitions you will use at once: **Require a tag and its value on resources**, **Allowed locations**, **Inherit a tag from the resource group if missing** (a `Modify` policy), and **Allowed virtual machine size SKUs**.
- Policy evaluates resource properties in Azure Resource Manager. It does not look inside a VM or read data in a storage account.

### In practice
- Find built-in definitions by name:

```bash
az policy definition list --query "[?policyType=='BuiltIn' && contains(displayName,'Allowed locations')].{name:name, display:displayName}" --output table
```

- A custom rule that denies any resource without an `owner` tag looks like this:

```json
{
  "if": {
    "field": "tags['owner']",
    "exists": "false"
  },
  "then": {
    "effect": "[parameters('effect')]"
  }
}
```

- Making the effect a parameter lets you assign it with `Audit` first and switch to `Deny` later without editing the definition.
- Create a custom definition from a rules file:

```bash
az policy definition create --name require-owner-tag --display-name "Require an owner tag" \
  --mode Indexed --rules rules.json --params params.json
```

- `Indexed` mode only evaluates resource types that support tags and locations. Use `All` when the rule must cover resource groups and subscriptions too.

### Common mistakes
- Starting with `Deny` and breaking deployments, including automated ones.
- Writing a custom definition when a built-in one already exists.
- Forgetting that `Audit` does not stop anything.
- Assigning many single policies one by one instead of grouping them in an initiative.

### Key terms
- **Policy definition**: a rule with a condition and an effect.
- **Effect**: what Azure Policy does when the condition matches.
- **Initiative**: a group of policy definitions assigned together.
- **Built-in / custom**: supplied by Microsoft, or written by you.

## Lesson 3: Assigning and remediating

A definition does nothing until you assign it to a scope. Assigning is also the moment you decide how strict to be.

### Key ideas
- A **policy assignment** links a definition or initiative to a **scope**, with parameter values. It applies to everything in that scope, including resources created later.
- Assigning at a **management group** covers every subscription beneath it. Management groups form a tree of up to six levels under the tenant root, and a subscription belongs to one group at a time.
- An **exclusion** (called a not-scope) leaves out a child scope, such as a sandbox subscription. An **exemption** waives a rule for one resource or scope, with a reason and an optional expiry date, and is the better tool for approved exceptions because it is recorded.
- A new or changed assignment takes effect for new requests after a few minutes. Existing resources are only evaluated, not changed.
- To fix existing resources, you run a **remediation task**. It applies to `Modify` and `DeployIfNotExists` policies and uses a **managed identity** attached to the assignment. That identity needs the roles the fix requires, such as Tag Contributor for adding tags.
- A safe rollout is: assign with `Audit` (or `DoNotEnforce` mode), read the results, fix or exempt what is wrong, then change to `Deny`.

### In practice
- Assign the built-in **Allowed locations** policy to a subscription in audit mode. Look up the definition name first, then assign it (replace the subscription ID with your own):

```bash
az policy assignment create --name allowed-regions \
  --display-name "Allowed regions: UK only" \
  --policy "<definition-id-or-name>" \
  --scope "/subscriptions/00000000-0000-0000-0000-000000000000" \
  --params '{ "listOfAllowedLocations": { "value": ["uksouth", "ukwest"] } }' \
  --enforcement-mode DoNotEnforce
```

- `DoNotEnforce` evaluates and reports but does not block anything, so it is a safe first step.
- Add a tag from the resource group automatically with a `Modify` policy, then fix existing resources. This assumes you have already assigned a built-in `Modify` policy such as "Inherit a tag from the resource group if missing" with the assignment name `inherit-owner-tag` (use `az policy assignment create` as above, with `--mi-system-assigned` and `--location`):

```bash
az policy remediation create --name fix-owner-tags \
  --policy-assignment inherit-owner-tag \
  --resource-group rg-prod
```

- Give an exception to one resource group:

```bash
az policy exemption create --name legacy-app-region \
  --policy-assignment "/subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.Authorization/policyAssignments/allowed-regions" \
  --exemption-category Waiver \
  --scope "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-legacy"
```

### Common mistakes
- Assigning `Modify` or `DeployIfNotExists` without giving the managed identity the roles it needs, so remediation fails.
- Expecting a new assignment to fix existing resources on its own.
- Using exclusions for exceptions, so nobody knows why a scope is outside the rules.
- Assigning on a subscription when a management group would cover all of them.

### Key terms
- **Assignment**: a policy or initiative applied to a scope.
- **Enforcement mode**: `Default` enforces the effect. `DoNotEnforce` only reports.
- **Exemption**: a recorded waiver for a resource or scope.
- **Remediation task**: a job that fixes existing non-compliant resources.

## Lesson 4: AWS Organizations SCPs and Config

AWS reaches the same goals with different tools. SCPs set the outer limits, and AWS Config detects and reports on resources.

### Key ideas
- **AWS Organizations** groups accounts into **organizational units** (OUs) under a root. It is the equivalent of Azure management groups, and each account is the equivalent of a subscription.
- A **service control policy (SCP)** sets the maximum permissions for accounts in an OU or account. It never grants access by itself: an action is allowed only if both the SCP and the identity's IAM policy allow it. SCPs do not apply to the management account.
- SCPs are preventive. A common one denies actions when `aws:RequestedRegion` is not in an approved list. Global services such as IAM and Route 53 must be left out of that rule, or you lock yourself out.
- **AWS Config** records the configuration of resources and checks them against **Config rules**. It is detective: it reports `NON_COMPLIANT` resources and does not block anything.
- Many **managed rules** exist, such as `required-tags` and `s3-bucket-public-read-prohibited`. A **conformance pack** is a group of rules, like an Azure initiative.
- Config rules can trigger **remediation** with an AWS Systems Manager Automation document.
- **Tag policies** in Organizations standardise tag names and values, and can enforce them for supported resource types.

### In practice
- A region-restriction SCP, kept short for clarity (test it on one account before attaching it widely):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideApprovedRegions",
      "Effect": "Deny",
      "NotAction": ["iam:*", "organizations:*", "route53:*", "support:*", "sts:*"],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": { "aws:RequestedRegion": ["eu-west-2", "eu-west-1"] }
      }
    }
  ]
}
```

- Add a Config rule that flags resources missing an `owner` tag:

```bash
aws configservice put-config-rule --config-rule '{
  "ConfigRuleName": "required-owner-tag",
  "Source": { "Owner": "AWS", "SourceIdentifier": "REQUIRED_TAGS" },
  "InputParameters": "{\"tag1Key\":\"owner\"}"
}'
```

- List non-compliant resources:

```bash
aws configservice get-compliance-details-by-config-rule \
  --config-rule-name required-owner-tag --compliance-types NON_COMPLIANT
```

### Common mistakes
- Thinking an SCP grants permissions. It only limits them.
- Forgetting that SCPs skip the management account, so keep workloads out of it.
- Blocking global services in a region rule.
- Expecting Config rules to stop the action. They report afterwards, unless you add remediation.

### Key terms
- **SCP**: a policy that sets the maximum permissions in an organisation unit or account.
- **OU**: an organizational unit, a group of accounts.
- **AWS Config rule**: a check of resource configuration that marks it compliant or not.
- **Conformance pack**: a group of Config rules deployed together.

## Lesson 5: Measuring compliance

A rule you cannot measure is a wish. Compliance reporting shows whether the rules work, and whether it is safe to move from audit to deny.

### Key ideas
- Azure Policy evaluates resources when they are created or changed, when an assignment changes, and on a **standard compliance scan every 24 hours**. You can also start a scan on demand.
- Each resource is **Compliant**, **Non-compliant**, **Exempt** or **Not started**. An assignment's **compliance percentage** is the share of compliant resources, so a low result may mean a few widespread problems.
- The **Policy** page in the Azure portal shows compliance by assignment and by resource. **Azure Resource Graph** queries the same data across subscriptions, and **Microsoft Defender for Cloud** shows regulatory compliance based on initiatives.
- In AWS, the Config dashboard shows compliance by rule. **Config aggregators** collect results from many accounts and regions into one view.
- Review non-compliance by cause. A resource may be wrong because the rule is too broad, so fix the rule, not only the resource.
- **Blueprints and landing zones.** A **landing zone** is a pre-built, governed environment: management groups, policies, networking and identity set up before teams arrive. Azure Blueprints was Microsoft's packaged way to deploy these, but it was retired in July 2026. Its replacements are template specs, Azure landing zone templates, Bicep or Terraform (modules 45 and 46) and policy assignments in code. AWS offers **Control Tower** to set up a governed multi-account environment.

### In practice
- Start an on-demand scan and read the summary:

```bash
az policy state trigger-scan --resource-group rg-prod
az policy state summarize --resource-group rg-prod
```

- List the non-compliant resources for one assignment:

```bash
az policy state list --resource-group rg-prod \
  --filter "complianceState eq 'NonCompliant' and policyAssignmentName eq 'allowed-regions'" \
  --query "[].{resource:resourceId, policy:policyDefinitionName}" --output table
```

- Find non-compliant resources across subscriptions with Resource Graph:

```bash
az graph query -q "policyresources | where type == 'microsoft.policyinsights/policystates' | where properties.complianceState == 'NonCompliant' | summarize count() by tostring(properties.policyAssignmentName)"
```

- Before switching an assignment from audit to deny, check that the non-compliant count is zero or that every remaining resource has an exemption. Then change the enforcement mode or effect, and note the change in the ticket.
- Report the result to the requester: the rules, the scope, the compliance percentage, the exemptions and the date.

### Common mistakes
- Switching to deny with no recent compliance data.
- Reading a scan result from yesterday as current. A scan can lag behind recent changes.
- Counting exemptions as compliant without reviewing them.
- Treating the compliance percentage as the goal, instead of fixing the rule or the process behind the failures.

### Key terms
- **Compliance state**: whether a resource meets a policy (compliant, non-compliant, exempt).
- **Compliance scan**: an evaluation of resources against assigned policies.
- **Landing zone**: a pre-configured, governed cloud environment for new workloads.
- **Config aggregator**: an AWS Config view that collects results from several accounts and regions.
