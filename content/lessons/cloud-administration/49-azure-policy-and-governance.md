# Module 49: Azure Policy and Governance

Tags, naming rules and approved regions only work if people follow them, and in a busy cloud environment they do not. This module teaches governance: setting rules once and having the platform enforce them. You will learn how management groups organise subscriptions, how Azure Policy audits or blocks non-compliant resources, how to roll a rule out safely, how AWS does the same job with Organizations and Config, and how to report compliance to the people who asked.

## Lesson 1: What governance means

**Governance** is the set of rules, and the tools that enforce them, that keep a cloud environment secure, compliant and affordable as many people create resources in it.

### Key ideas
- Without governance, every team makes its own choices: untagged resources nobody pays for, data stored in the wrong country, public storage, oversized VMs.
- Azure Role-Based Access Control (RBAC) controls **who** can do something. Azure Policy controls **what** a resource is allowed to look like. A user with Contributor access can still be stopped by a policy that denies a region.
- A **management group** is a container above subscriptions. Policy and RBAC assigned to a management group flow down to every subscription and resource beneath it. Each management group or subscription has one parent, and every tenant has a root management group.
- A common layout is a management group for platform subscriptions (networking, identity, monitoring) and one for landing zones, with child groups for production and non-production.
- A **landing zone** is a pre-governed subscription where a team can deploy a workload safely: network, identity, policy and monitoring are already in place. Microsoft's Cloud Adoption Framework describes Azure landing zones as a reference design.
- Azure Blueprints was an older way to package these pieces. Microsoft has retired it, so new environments use landing zone templates, Template Specs, Bicep and Deployment Stacks instead.
- AWS uses AWS Organizations (accounts grouped into organizational units), service control policies and AWS Config for the same goals. AWS Control Tower sets up a governed multi-account landing zone.

### In practice
- Create a management group and move a subscription into it:

```bash
az account management-group create --name mg-landing-zones --display-name "Landing Zones"
az account management-group subscription add --name mg-landing-zones --subscription <subscription-id>
```

- List the hierarchy to see what inherits from what:

```bash
az account management-group list --output table
az account management-group show --name mg-landing-zones --expand --recurse
```

- Assign rules as high as they apply to everyone, and as low as the exceptions require. A rule about approved regions usually belongs on a top-level management group.

### Common mistakes
- Treating governance as a one-time project instead of an ongoing process.
- Assigning every rule to individual subscriptions, which means repeating work and missing new subscriptions.
- Confusing RBAC with Policy. RBAC does not stop an allowed person making a non-compliant choice.
- Starting with the strictest rule on production on day one, without testing its effect.

### Key terms
- **Governance**: rules and enforcement that keep an environment safe, compliant and affordable.
- **Management group**: a container above subscriptions used to apply policy and access at scale.
- **Landing zone**: a pre-configured, governed environment for deploying workloads.
- **Guardrail**: a rule that limits what is possible without blocking normal work.

## Lesson 2: Policies, initiatives and effects

**Azure Policy** evaluates resource properties against rules you define and either reports the result or acts on it.

### Key ideas
- A **policy definition** is a rule in JSON: an `if` condition that matches a resource, and a `then` that names the **effect**.
- Microsoft provides hundreds of built-in definitions, such as "Allowed locations" and "Require a tag on resources". Write your own only when no built-in fits.
- An **initiative** (policy set definition) bundles many definitions so they can be assigned and tracked together, for example all the controls for a compliance standard.
- The effect decides what happens to a matching resource:

| Effect | What it does |
|---|---|
| Audit | Allows the resource and records it as non-compliant |
| Deny | Blocks the create or update request |
| Modify | Adds, changes or removes properties such as tags |
| DeployIfNotExists | Deploys a related resource if it is missing, such as a diagnostic setting |
| AuditIfNotExists | Records non-compliance if a related resource is missing |
| Disabled | Turns the rule off without removing it |

- Policy evaluates resources when they are created or updated and also scans existing resources on a regular cycle. Deny never deletes something that already exists: it marks it non-compliant.
- The definition `mode` matters. `Indexed` evaluates only resource types that support tags and location, which is right for tag and region rules. `All` evaluates every resource type.

### In practice
- A custom definition that denies resources with no `owner` tag, saved as `rule.json`:

```json
{
  "if": {
    "field": "tags['owner']",
    "exists": "false"
  },
  "then": {
    "effect": "deny"
  }
}
```

```bash
az policy definition create --name require-owner-tag \
  --display-name "Require an owner tag" \
  --mode Indexed --rules rule.json
```

- Find built-in definitions by name:

```bash
az policy definition list \
  --query "[?contains(displayName, 'Allowed locations')].{name:name, display:displayName}" \
  --output table
```

- Before writing a rule, read a built-in one and copy its structure.

### Common mistakes
- Choosing Deny first. A rule that blocks existing deployment pipelines at 9am on Monday causes an outage.
- Using mode `All` for a tag rule, which produces confusing results on resource types that cannot have tags.
- Writing a custom policy when a built-in already exists and is maintained by Microsoft.
- Forgetting that policy only looks at the properties of the resource. It cannot judge intent.

### Key terms
- **Policy definition**: a rule with a condition and an effect.
- **Initiative**: a group of policy definitions assigned together.
- **Effect**: the action taken when a resource matches the rule.
- **Mode**: which resource types a definition evaluates.

## Lesson 3: Assigning and remediating

A definition does nothing until it is **assigned** to a scope. Assignment is where you choose the scope, the parameters and how strictly to enforce.

### Key ideas
- An **assignment** links a definition or initiative to a scope: a management group, subscription, resource group or single resource. It applies to everything below.
- **Parameters** let one definition serve many cases. "Allowed locations" takes a list of regions; "Require a tag on resources" takes a tag name.
- **Enforcement mode** can be `Default` or `DoNotEnforce`. With `DoNotEnforce` the policy evaluates and reports but does not block, so you can see the impact first.
- The safe rollout is: assign with an Audit effect (or `DoNotEnforce`), review what would break, fix or exempt, then switch to Deny.
- An **exemption** excuses a resource or scope from an assignment, with an expiry date and a reason. Use it for approved exceptions instead of weakening the rule.
- **Remediation** fixes existing non-compliant resources. It applies to Modify and DeployIfNotExists effects, using a **managed identity** on the assignment that has the roles needed to make the change. Audit and Deny cannot be remediated this way: you fix those resources yourself.
- New assignments take a few minutes to take effect, and the full compliance picture can take longer.

### In practice
- Assign the built-in "Allowed locations" definition to a resource group, allowing two regions. Look up the name or ID first, then pass the parameters as JSON:

```bash
az policy assignment create --name allowed-regions \
  --display-name "Allowed regions: UK only" \
  --policy "e56962a6-4747-49cd-b67b-bf8b01975c4c" \
  --scope /subscriptions/<subscription-id>/resourceGroups/rg-shop-dev \
  --params '{"listOfAllowedLocations":{"value":["uksouth","ukwest"]}}'
```

- Create a remediation task for non-compliant resources covered by a Modify or DeployIfNotExists assignment:

```bash
az policy remediation create --name fix-tags \
  --policy-assignment <assignment-id> \
  --resource-group rg-shop-dev
```

- Try the rule: create a resource in a region that is not allowed and read the error. A Deny reports that the resource was disallowed by policy and names the assignment.

### Common mistakes
- Switching straight to Deny on a subscription that real teams are deploying into.
- Expecting remediation to work for an Audit policy.
- Forgetting the managed identity needs permissions, so remediation fails with an authorization error.
- Using broad exemptions with no expiry, so the exception becomes permanent.
- Testing the rule at one scope and assuming it applies at another that it does not cover.

### Key terms
- **Assignment**: applying a definition or initiative to a scope.
- **Parameter**: a value supplied at assignment, such as a list of regions.
- **Exemption**: a time-limited exception to an assignment.
- **Remediation task**: a job that fixes existing resources for Modify and DeployIfNotExists policies.

## Lesson 4: AWS Organizations SCPs and Config

AWS reaches the same goals with different tools. A **service control policy** (SCP) limits what accounts can do, and **AWS Config** records and checks how resources are configured.

### Key ideas
- **AWS Organizations** groups accounts into organizational units (OUs) under a root. Policies attach to the root, an OU or an account.
- An SCP sets the **maximum permissions** available in the accounts it covers. It never grants access. An action must be allowed by both the SCP and the user's own IAM policy.
- SCPs affect users and roles in member accounts, including the root user of those accounts. They do not affect the organization's management account, so keep workloads out of it.
- A common SCP denies actions outside approved regions, using the `aws:RequestedRegion` condition. Global services such as IAM need to be excluded, or the rule locks you out.
- **Tag policies** (another Organizations policy type) define the allowed tag keys and values. They report non-compliance; to block creation you pair them with SCPs or other controls.
- **AWS Config** continuously records resource configuration and evaluates it with **rules**, such as the managed rule `required-tags`. Config is detective: it reports non-compliance after the fact and can trigger remediation through Systems Manager Automation.
- A **conformance pack** is a bundle of Config rules, the AWS counterpart of an Azure initiative.
- Rough mapping: Azure Policy Deny is like an SCP, Azure Policy Audit is like Config rules, and management groups are like OUs.

### In practice
- An SCP that denies actions outside two regions (saved as `region-guardrail.json`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideApprovedRegions",
      "Effect": "Deny",
      "NotAction": ["iam:*", "organizations:*", "route53:*", "support:*", "budgets:*", "cloudfront:*"],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:RequestedRegion": ["eu-west-2", "eu-west-1"]
        }
      }
    }
  ]
}
```

- Create the policy and attach it to an OU:

```bash
aws organizations create-policy --name region-guardrail \
  --description "Approved regions only" --type SERVICE_CONTROL_POLICY \
  --content file://region-guardrail.json
aws organizations attach-policy --policy-id <policy-id> --target-id <ou-id>
```

- Check tags with Config and read the results:

```bash
aws configservice describe-compliance-by-config-rule
```

- Attach an SCP to a test OU first and sign in as a test user to confirm it blocks what you expect.

### Common mistakes
- Believing an SCP grants permissions. It only restricts them.
- Attaching a region-deny SCP at the root without excluding global services.
- Forgetting the management account is not restricted by SCPs.
- Expecting AWS Config to block resource creation. It detects and reports.

### Key terms
- **Service control policy (SCP)**: an Organizations policy that sets the maximum permissions for accounts.
- **Organizational unit (OU)**: a group of AWS accounts in an organization.
- **AWS Config**: a service that records resource configuration and checks it against rules.
- **Conformance pack**: a bundle of Config rules and remediation actions.

## Lesson 5: Measuring compliance

A rule you cannot measure is only a hope. **Compliance reporting** shows how many resources follow each policy, which do not, and whether the number is improving.

### Key ideas
- Azure Policy reports the compliance state of every resource for every assignment: `Compliant`, `NonCompliant`, `Exempt` or `Not started`.
- The compliance percentage for a policy is compliant resources divided by resources evaluated. An initiative combines its policies.
- The **Compliance** page of Azure Policy in the portal shows overall results with drill-down to each non-compliant resource and the reason.
- Evaluation runs when a resource changes and about once every 24 hours for the whole scope. You can start a scan on demand rather than waiting.
- Reports should lead to action: a list of non-compliant resources grouped by owner, with a deadline, is more useful than a score.
- Once an Audit assignment shows few or no non-compliant resources and the owners are warned, switch the effect to Deny. Keep reporting afterwards, because drift and exemptions still need review.
- In AWS, Config shows compliance per rule and per resource, and an **aggregator** collects results from many accounts and regions into one view.

### In practice
- Trigger a scan and view a summary:

```bash
az policy state trigger-scan --resource-group rg-shop-dev
az policy state summarize --resource-group rg-shop-dev
```

- List the non-compliant resources and which policy they break:

```bash
az policy state list --resource-group rg-shop-dev \
  --filter "complianceState eq 'NonCompliant'" \
  --query "[].{resource:resourceId, policy:policyDefinitionName}" --output table
```

- A short compliance report for a change ticket states the scope, the assignments, the compliant percentage before and after, the exceptions granted and the date Deny takes effect.

### Common mistakes
- Reading the compliance score right after assigning a policy, before evaluation has finished.
- Reporting a percentage without saying which resources and owners are behind it.
- Granting exemptions and never reviewing them.
- Stopping at Audit forever, so the rule never changes behaviour.
- Treating a 100% score as proof of security. It only proves the resources match the rules you wrote.

### Key terms
- **Compliance state**: whether a resource meets an assignment's rule.
- **Compliance percentage**: the share of evaluated resources that are compliant.
- **Drift**: change over time that moves a resource out of compliance.
- **Aggregator**: an AWS Config feature that collects compliance data from many accounts and regions.
