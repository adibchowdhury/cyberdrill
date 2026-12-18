# Module 57: Azure Policy and Governance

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

## Lesson 6: Policy exemptions, deployIfNotExists and policy as code

Lesson 3 covered assigning a policy and remediating it. Real governance also needs a way to say "not this one, for now", rules that fix things automatically, and a way to manage the rules themselves safely.

### Key ideas
- An **exemption** excludes a resource, or a scope, from one policy assignment without removing the assignment for everyone else. It is a separate Azure resource, so it has an owner, a reason and a record.
- An exemption has a **category**. **Waiver** means the resource does not meet the rule and the owner accepts that. **Mitigated** means the intent of the rule is met another way. Both are shown in the compliance report as exempt, not as compliant.
- Always give an exemption an **expiry date** and a description that names the ticket and the reason. An exemption with no end date is a permanent hole that nobody reviews.
- A **`deployIfNotExists`** effect checks a resource and, when a related resource is missing, deploys it. Examples are a diagnostic setting for every Key Vault or a monitoring agent for every VM.
- A **`modify`** effect adds, replaces or removes properties on a resource, most often tags. It is the usual way to add a missing tag at creation.
- Both effects run as a **managed identity** on the assignment. The policy definition lists the roles it needs in `roleDefinitionIds`, and the identity must hold them at the assignment scope, or the deployment fails with an authorization error.
- These effects act on new and changed resources automatically. Resources that already existed are only fixed when you run a **remediation task** (lesson 3).
- **Policy as code** means the definitions, initiatives, assignments and exemptions are files in Git, changed by pull request and deployed by a pipeline (module 55). You get review, history, a test stage and an easy rollback.
- A safe rollout order is: test in a sandbox subscription, assign with `Audit` or `DoNotEnforce` mode, read the compliance results, and only then move to `Deny` or a remediating effect.
- Keep exemptions in code as well, so each one is visible in review and its expiry date is in the file.

### In practice
- Create a time-limited exemption for one resource group. The IDs are examples:

```bash
az policy exemption create \
  --name "ex-legacy-app-tls" \
  --policy-assignment "/subscriptions/<sub-id>/providers/Microsoft.Authorization/policyAssignments/require-tls12" \
  --scope "/subscriptions/<sub-id>/resourceGroups/rg-legacy-app" \
  --exemption-category Waiver \
  --expires-on "2027-03-31T00:00:00Z" \
  --display-name "Legacy app TLS, ticket CHG-1042"
```

- Find every exemption that is about to expire, and make that a regular review:
  1. In the portal, open Policy, then Authoring, then Exemptions.
  2. Sort by expiry date.
  3. For each one near its date, either fix the resource or renew the exemption with a new ticket.
- Assign a `deployIfNotExists` policy and give it an identity. The assignment needs a location because it has a managed identity:

```bash
az policy assignment create \
  --name "kv-diagnostics" \
  --policy "<policy-definition-id>" \
  --scope "/subscriptions/<sub-id>" \
  --mi-system-assigned \
  --location uksouth \
  --role Contributor \
  --identity-scope "/subscriptions/<sub-id>"
```

- Create a Key Vault that has no diagnostic setting, wait for evaluation, and check that the policy deployed one. Then run a remediation task for the vaults that already existed.
- Lay out a policy repository like this, and let the pipeline deploy it in order:
  1. `definitions/` for custom policy definitions.
  2. `initiatives/` for the groups of definitions.
  3. `assignments/` for where each one applies, with its enforcement mode.
  4. `exemptions/` for each exemption with its expiry date.

### Common mistakes
- Granting an exemption with no expiry date and no ticket.
- Exempting a whole subscription when only one resource needed it.
- Assigning a `deployIfNotExists` policy without giving its identity the roles it needs, so every remediation fails.
- Switching a new policy straight to `Deny` in production without an audit period, which blocks deployments that were working yesterday.
- Editing policies in the portal while the repository says something different, so Git no longer describes what is enforced.

### Key terms
- **Exemption**: a record that excludes a resource or scope from an assignment, with a category and an optional expiry.
- **Waiver**: an exemption category for a rule that is knowingly not met.
- **Mitigated**: an exemption category for a rule whose intent is met another way.
- **Policy as code**: managing policy definitions, assignments and exemptions as files in version control.

## Lesson 7: Moving from Blueprints to template specs and deployment stacks

Azure Blueprints was Microsoft's older way to package a set of governance resources and deploy them together. Microsoft has announced its retirement and points teams to two replacements. If you meet Blueprints in an existing environment, this lesson tells you what to use instead.

### Key ideas
- **Azure Blueprints** bundled role assignments, policy assignments, ARM templates and resource groups into a versioned package that could be assigned to a subscription and locked. Microsoft has announced that it is deprecated and retiring, so do not start new work on it.
- Two services cover its main jobs. **Template specs** store a versioned template in Azure so others can deploy it. **Deployment stacks** manage a group of resources as one unit.
- A **template spec** is an Azure resource that holds an ARM or Bicep template (Bicep compiles to ARM). You publish a **version**, give people permission to read it, and they deploy it by reference without needing access to the source repository.
- Because a template spec is an ordinary Azure resource, Azure RBAC controls who can read and deploy it (module 11), and it can sit in a central subscription for the whole organization.
- A **deployment stack** deploys a template and then remembers which resources it created. It can protect them with **deny settings**, so most people cannot change or delete them outside the stack, and it can clean up when you remove a resource from the template.
- The stack's **action on unmanage** setting says what happens to a resource that is no longer in the template: detach it (leave it alone), delete the resource, or delete the resources and resource groups.
- Deny settings have a mode: `denyDelete` blocks deletion, and `denyWriteAndDelete` blocks changes too. You can exclude named principals, so the pipeline identity can still manage the stack.
- Together they cover the old pattern: the template spec holds the approved template, the stack deploys and protects it, and policy (lessons 2 and 3) keeps enforcing the rules. Role assignments and policy assignments go in the template as resources.
- Migrating is a rebuild, not a button. Export what the blueprint assigned, express it in Bicep, publish it as a template spec, and deploy it as a stack in a test subscription before you touch the real ones.

### In practice
- Publish a template as a template spec version:

```bash
az ts create \
  --name landing-zone-baseline \
  --version 1.0 \
  --resource-group rg-shared-templates \
  --location uksouth \
  --template-file main.bicep
```

- Deploy that version into a resource group:

```bash
az deployment group create \
  --resource-group rg-workload-01 \
  --template-spec "/subscriptions/<sub-id>/resourceGroups/rg-shared-templates/providers/Microsoft.Resources/templateSpecs/landing-zone-baseline/versions/1.0"
```

- Deploy a deployment stack with protection:

```bash
az stack group create \
  --name stack-workload-01 \
  --resource-group rg-workload-01 \
  --template-file main.bicep \
  --action-on-unmanage deleteAll \
  --deny-settings-mode denyDelete
```

- Test it: try to delete one of the stack's resources in the portal and read the denial. Then remove a resource from the template, redeploy, and check that the stack removed it.
- For a migration, list what each blueprint assigns, rebuild that as Bicep, run a what-if in a sandbox, and keep the old blueprint assignment until the stack matches it.

### Common mistakes
- Starting new governance work on Azure Blueprints because an old document says to.
- Setting `deleteAll` on a stack without checking which resources the template contains, then losing a resource you meant to keep. Start with `detachAll` while you learn.
- Locking resources with deny settings and forgetting to exclude the pipeline identity, so the pipeline cannot update its own stack.
- Treating a template spec as a place for secrets. It holds the template, not the values, so pass secrets from Key Vault at deployment time.

### Key terms
- **Azure Blueprints**: the older packaged governance service, deprecated and being retired.
- **Template spec**: a versioned template stored as an Azure resource and deployed by reference.
- **Deployment stack**: a managed group of resources deployed from one template, with optional protection and clean-up.
- **Deny settings**: stack rules that block deletion or changes to the stack's resources outside the stack.
