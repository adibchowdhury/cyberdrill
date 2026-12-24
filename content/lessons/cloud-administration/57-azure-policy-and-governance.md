# Module 57: Azure Policy and Governance

Tags, naming rules and approved regions only work if people follow them, and in a busy cloud environment they do not. This module teaches governance: setting rules once and having the platform enforce them. You will learn how management groups organise subscriptions, how Azure Policy audits or blocks non-compliant resources, how to roll a rule out safely, how AWS does the same job with Organizations and Config, and how to report compliance to the people who asked.

## Lesson 1: What governance means

Picture a company whose cloud bill has doubled and nobody can say why. Some resources have no owner tag, a database was created in a country the company's contracts do not allow, a storage account is open to the internet, and a developer left a very large virtual machine running over the holidays. Nobody did anything unusual: each person made a reasonable choice with no rules to guide them. Governance is how you prevent this. By the end of this lesson you can explain what governance is, how it differs from access control, how management groups let you apply rules to many subscriptions at once, and what a landing zone is.

### Rules that people do not have to remember

**Governance** is the set of rules, and the tools that enforce them, that keep a cloud environment secure, compliant and affordable while many people create resources in it. The important word is enforce. A wiki page that says "always add an owner tag" is a hope. A rule that the platform checks every time someone creates a resource is governance.

Typical rules cover where data may live (approved regions), how resources are labelled (tags such as `owner` and `cost-centre`), what may be created (no public IP addresses on databases, no huge VM sizes in a test subscription) and which monitoring must be switched on. Good governance sets **guardrails**: limits that stop the dangerous choices but leave people free to work. A guardrail on a mountain road keeps a car from going over the edge, and it does not tell the driver where to go.

### Governance and access control answer different questions

You have already met Azure role-based access control (RBAC, module 11). It decides **who** may do something: Priya has Contributor on a resource group, so she can create resources there. Azure Policy, the governance service of this module, decides **what a resource is allowed to look like**, whoever creates it.

The difference matters in a case like this. Priya has Contributor, which includes the right to create a virtual machine. If your company only allows UK regions and Priya tries to create a VM in the United States, RBAC says she is allowed to create VMs, but Azure Policy blocks the request because the region is not approved. Microsoft's documentation states the same point: even if a person has permission to perform an action, Azure Policy still blocks the create or update if the result would not comply. You need both tools. RBAC without policy lets trusted people make non-compliant choices, and policy without RBAC does not control who may act.

### Management groups: one rule for many subscriptions

A company usually has more than one subscription: one for production, one for testing, one per team. Assigning the same rules to each subscription one at a time is slow and easy to forget, especially when a new subscription is created. A **management group** is a container above subscriptions. Rules and role assignments given to a management group are inherited by every subscription and resource beneath it.

The structure is a tree with some fixed rules. Every Microsoft Entra tenant has one **root management group** (displayed as "Tenant root group") that all other groups and subscriptions sit under. Each management group or subscription has exactly one parent, and a tree can be up to six levels deep, not counting the root and the subscription level. New subscriptions land in the root group until you move them. Because anything assigned at the root affects the whole tenant, keep only "must have" rules there.

A common layout has one branch for **platform** subscriptions (shared networking, identity and monitoring) and one for **landing zones**, with child groups for production and non-production. A rule that every region must be approved goes near the top. A stricter rule that only applies to production goes on the production group.

### Landing zones

When a team asks for a place to run their application, you do not want to build their environment from nothing each time. A **landing zone** is a subscription that has already been prepared and governed: it has network connectivity, identity, policy and monitoring in place, so the team can deploy a workload safely from the first day. Microsoft's Cloud Adoption Framework describes Azure landing zones as a reference design, and its implementation options are Bicep and Terraform templates.

Azure Blueprints used to package these pieces together. Microsoft has announced that Blueprints will be retired on 31 January 2027, with a phased retirement that began in July 2026, and it points teams to template specs and deployment stacks. Lesson 7 covers the replacement, so do not start new work on Blueprints.

### The same job on AWS

AWS solves the same problem with different pieces. AWS Organizations groups accounts into organizational units, service control policies limit what the accounts can do, and AWS Config checks how resources are configured. AWS Control Tower builds a governed multi-account landing zone. Lesson 4 compares them in detail.

The main differences are worth knowing before you read lesson 4. AWS usually separates workloads by account, where Azure uses subscriptions inside one tenant, so a typical AWS organization has many accounts. And AWS splits the work: one service limits what accounts may do, and another reports on how resources are configured. Azure Policy does both jobs in one place.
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

### Key ideas

- Governance is rules plus the tools that enforce them, so people do not have to remember them.
- RBAC controls who can act. Azure Policy controls what a resource may look like, and it can block an action that RBAC would allow.
- A management group is a container above subscriptions. Policy and role assignments flow down to everything beneath it.
- Every tenant has one root management group, each group or subscription has one parent, and a tree can be six levels deep.
- Put broad rules high in the tree and exceptions low, and keep the root for must-have rules only.
- A landing zone is a pre-governed subscription where a team can deploy safely.
- Azure Blueprints is being retired on 31 January 2027, so new work uses template specs and deployment stacks.
- AWS reaches the same goals with Organizations, service control policies, AWS Config and Control Tower.

### Key terms
- **Governance**: rules and enforcement that keep an environment safe, compliant and affordable.
- **Management group**: a container above subscriptions used to apply policy and access at scale.
- **Landing zone**: a pre-configured, governed environment for deploying workloads.
- **Guardrail**: a rule that limits what is possible without blocking normal work.

## Lesson 2: Policies, initiatives and effects

Lesson 1 said that governance needs rules the platform can enforce. In Azure those rules are written as policy definitions. This lesson explains what a definition contains, how definitions are grouped into initiatives, and how the effect decides whether a non-compliant resource is merely reported or blocked. Understanding effects is the key to rolling policy out without breaking your colleagues' deployments.

### What a policy definition is

**Azure Policy** compares the properties of resources with rules you write and then either reports the result or acts on it. A **policy definition** is one rule, written in JSON. It has two main parts. The `if` part is a condition that decides which resources the rule matches. The `then` part names the **effect**, the action to take when a resource matches.

Suppose the rule is "every resource must have an `owner` tag". The condition matches any resource where the tag `owner` does not exist, and the effect decides what happens to it. You will see the exact JSON under "In practice". The point to hold on to is that a definition says what to look for and what to do. It does not yet apply to anything; lesson 3 covers applying it.

Microsoft supplies hundreds of **built-in** definitions, such as "Allowed locations", "Allowed virtual machine size SKUs" and "Add a tag to resources". They are maintained by Microsoft and updated as services change, so look for a built-in one first. Write a **custom** definition only when none of them fits your rule.

### Initiatives: rules assigned together

Real requirements come in bundles. A security standard might need forty checks. Assigning and tracking forty separate definitions would be tedious, so an **initiative** (also called a policy set definition) groups many definitions so that you assign and report on them as one. Microsoft recommends using an initiative even for a single policy, because you can add more definitions to it later without creating new assignments.

A practical example is a baseline for every new subscription. It might contain the allowed-locations rule, the owner-tag rule, a rule denying public IP addresses on databases and a rule requiring diagnostic settings. Assigning the one initiative at a management group applies all four, and the compliance report shows the four results side by side, so you can see which rule is causing most of the non-compliance.
### Effects: what happens to a matching resource

The effect is the most important choice in a definition, because it decides how much the rule disturbs people. The effects you will use most are these.

| Effect | What it does |
| --- | --- |
| Audit | Allows the resource and records it as non-compliant |
| Deny | Blocks the create or update request |
| Modify | Adds, changes or removes properties such as tags |
| DeployIfNotExists | Deploys a related resource if it is missing, such as a diagnostic setting |
| AuditIfNotExists | Records non-compliance if a related resource is missing |
| Disabled | Turns the rule off without removing it |

Audit and Deny look at the resource itself. AuditIfNotExists and DeployIfNotExists look at a related resource, for example whether a virtual machine has a particular extension or a Key Vault has a diagnostic setting. Modify changes the request on its way in, which is why it is the usual way to add a missing tag rather than reject the resource.

Each assignment is evaluated independently, and the overall result is the most restrictive combination. If one assignment denies a resource and another only audits it, the resource is denied.

### When policy evaluates

Policy checks a resource when it is created or updated, when a new assignment applies to its scope, when an assigned definition is updated, and as part of a standard evaluation cycle that runs about once every 24 hours. Two consequences follow. A Deny effect stops new and changed resources, but it never deletes something that already exists: that resource is marked non-compliant. Changing an assigned definition also re-evaluates existing resources, so read the compliance results again after every edit. And a new assignment does not give an answer instantly, because existing resources are evaluated afterwards.

### Mode: which resource types a rule looks at

A definition has a `mode`. Mode `Indexed` evaluates only resource types that support tags and a location, which is correct for tag and region rules. Mode `All` evaluates every resource type, including resource groups and subscriptions. Using `All` for a tag rule gives confusing results on resource types that cannot carry tags.

Most of the time you will not choose a mode yourself, because the built-in definitions already have the right one. It matters when you write a custom rule. If a tag rule behaves strangely, with resource types showing as non-compliant that cannot carry tags at all, check the mode first. There are also special modes for resource providers such as Kubernetes and Key Vault, which look inside those services, but you do not need them for the basic rules in this module.
### Choosing an effect

Start with Audit, because it tells you the impact of a rule without stopping anyone. Microsoft's own guidance is to begin with audit or auditIfNotExists before using an enforcing effect. A Deny that blocks a deployment pipeline at nine on Monday morning is an outage you created. After you have read the results, fix or exempt what is found, and then move to Deny, Modify or DeployIfNotExists.

Also remember that effects can be combined across assignments. You might audit a tag rule at the top of the tree while a stricter assignment lower down denies the same thing in production. Because the combined result is the most restrictive one, a resource that passes the audit but fails the deny is still blocked. When a deployment is refused and you cannot see why, list every assignment that applies at that scope, not only the one you remember.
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

### Key ideas

- A policy definition is a JSON rule with an `if` condition that matches resources and a `then` that names the effect.
- Built-in definitions are maintained by Microsoft. Write a custom one only when no built-in fits.
- An initiative groups definitions so they can be assigned and reported together.
- Audit records, Deny blocks, Modify changes properties such as tags, DeployIfNotExists adds a missing related resource, AuditIfNotExists reports a missing one, and Disabled turns a rule off.
- Policy checks resources on create or update, when assignments change, and about every 24 hours. Deny never deletes existing resources.
- Mode `Indexed` suits tag and region rules. Mode `All` covers every resource type.
- Start with Audit and move to an enforcing effect only after reading the results.

### Key terms
- **Policy definition**: a rule with a condition and an effect.
- **Initiative**: a group of policy definitions assigned together.
- **Effect**: the action taken when a resource matches the rule.
- **Mode**: which resource types a definition evaluates.

## Lesson 3: Assigning and remediating

A policy definition by itself does nothing. It is a rule on a shelf. It starts to matter when you assign it to a scope, and the way you make that assignment decides whether the rollout goes smoothly or interrupts your colleagues. This lesson shows how to assign a policy, how parameters make one definition serve many cases, how to preview a rule's effect before it blocks anything, and how to fix the resources that already break it.

### Assigning a definition to a scope

An **assignment** links a definition or initiative to a **scope**: a management group, a subscription, a resource group or a single resource. The assignment applies to everything below that scope, so a rule on a subscription covers every resource group in it. You can exclude a sub-scope from an assignment when part of the tree needs different rules. Remember the tree from lesson 1: put the assignment as high as the rule applies to everyone, and as low as the exceptions require.

By default an assignment follows the latest major version of the definition and picks up its minor and patch changes automatically, so if you edit a definition, the assignments that follow it use the new logic the next time they evaluate. An assignment can instead pin a version with its `definitionVersion` property, for example `1.*.*`, when you want changes to arrive only by a deliberate step.

### Parameters

Most definitions take **parameters**, values you supply when you assign them. The built-in "Allowed locations" definition takes a list of regions. The same definition can therefore allow UK regions for one subscription and EU regions for another, without a second definition. This is why built-in definitions are so reusable, and why you should write your own custom definitions with parameters instead of hard-coding values.

In practice, choose parameters that people can understand. A parameter named `listOfAllowedLocations` with a list of regions is clear. A rule that hides a region list inside its JSON forces the next administrator to edit and republish the definition for every change, which is the kind of manual work governance is meant to remove.
### Previewing the impact

Imagine you assign "Allowed locations" with Deny to a subscription where teams already deploy. If one pipeline creates a resource in an unapproved region, it begins to fail the moment the assignment takes effect. To avoid surprises, preview first.

An assignment has an **enforcement mode**, either `Default` or `DoNotEnforce`. With `DoNotEnforce` the policy is evaluated and the results appear in the compliance data, but the effect is not carried out, so a Deny does not block anything. You can see exactly which resources would have been blocked. The other preview technique is to assign the definition with an Audit effect first.

The safe sequence is therefore: assign with Audit or `DoNotEnforce`, review which resources are reported, fix them or grant exceptions, tell the owners, and only then switch to Deny.

### Exemptions for genuine exceptions

Sometimes a rule is right for most resources and wrong for one. A legacy application cannot use TLS 1.2 yet, or an experiment needs a region you normally forbid. An **exemption** excuses a resource or scope from an assignment, with a reason and an expiry date, while the rule continues for everything else. This is better than weakening the rule for everyone. Lesson 6 covers exemptions in detail.

Treat every exemption as a decision that someone owns. Record who asked, who approved it, and why, in the description or metadata, so that when the expiry date comes the reviewer can see whether the reason still holds. If you find yourself granting the same exemption to many resources, the rule itself may be wrong and should be changed instead.
### Remediating existing resources

Effects such as Modify and DeployIfNotExists act on new and changed resources automatically. Resources that existed before the assignment stay as they are until you run a **remediation task**, which applies the fix to existing non-compliant resources. For this to work the assignment needs a **managed identity**, an identity for the policy itself, and that identity must hold the roles the fix requires. If the identity lacks a role, the remediation fails with an authorization error. When you assign in the Azure portal, Azure Policy can create the identity and grant it the roles listed in the definition. When you use the CLI or an SDK, you grant the roles yourself.

Audit and Deny cannot be remediated, because the platform cannot decide how to repair your resource: you fix those yourself, for example by moving a resource or adding a tag.

### How long it takes

A new assignment takes a few minutes to start applying to new requests, and the full compliance picture for existing resources can take longer. If you test a rule by creating a non-compliant resource and nothing happens, wait a few minutes and try again before assuming the rule is wrong. A Deny reports that the request was disallowed by policy and names the assignment responsible, which is how you tell a policy block apart from a permissions error.

Another common confusion is scope. If you assign a rule to one resource group and then create the test resource in a different one, nothing is blocked, because the rule does not cover that scope. Check the scope on the assignment before you decide that the policy is broken.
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

### Key ideas

- An assignment applies a definition or initiative to a scope and covers everything below it.
- Parameters let one definition serve many cases, for example a list of allowed regions.
- `DoNotEnforce` mode, or an Audit effect, shows the impact of a rule without blocking anything.
- Safe rollout: assign with Audit or `DoNotEnforce`, review the results, fix or exempt, then switch to Deny.
- An exemption excuses one resource or scope, with a reason and an expiry date, instead of weakening the rule.
- Remediation tasks fix existing resources for Modify and DeployIfNotExists, using the assignment's managed identity and its roles.
- Audit and Deny cannot be remediated: you fix those resources yourself.
- Assignments take a few minutes to apply, and the full compliance view takes longer.

### Key terms
- **Assignment**: applying a definition or initiative to a scope.
- **Parameter**: a value supplied at assignment, such as a list of regions.
- **Exemption**: a time-limited exception to an assignment.
- **Remediation task**: a job that fixes existing resources for Modify and DeployIfNotExists policies.

## Lesson 4: AWS Organizations SCPs and Config

Azure Policy is one answer to governance. AWS answers it with a different set of services, and since many employers run both clouds, you should recognise the AWS names and the real differences behind them. AWS splits the job between a tool that limits what accounts are allowed to do and a tool that checks how resources are configured. This lesson explains each, how they differ from Azure Policy, and the mistakes that lock people out.

### Accounts and organizational units

In AWS the usual unit of separation is the **account**, where Azure uses subscriptions. **AWS Organizations** groups many accounts under one **root** and lets you arrange them in **organizational units (OUs)**, much like management groups. One account is the **management account**, which creates and pays for the organization. The rest are **member accounts**. You attach policies to the root, an OU or an individual account, and accounts inherit from everything above them.

The root user of each member account is also covered by what you attach above it. Accounts therefore have only the permissions allowed by every level between them and the root, which is why the placement of a policy in the tree matters as much as its wording.
### Service control policies set the ceiling

A **service control policy (SCP)** sets the maximum permissions available in the accounts it covers. The key word is maximum. An SCP never grants anything. For a user in a member account to perform an action, two things must both be true: the SCP allows it, and an IAM policy attached to that user or role grants it. If either is missing the action fails. This is why an SCP is a guardrail and not a permission.

SCPs apply to IAM users and roles in member accounts, including each member account's root user. They do not apply to the management account, so you should keep workloads out of it. They also do not restrict service-linked roles, which AWS services use on your behalf. AWS recommends testing an SCP on a small OU before attaching it to the root, because a mistake can lock people out of key services.

A common first SCP restricts regions. It denies every action when the requested region is not on an approved list, using the condition key `aws:RequestedRegion`. Because some services are global and are served from one region, such as IAM, the SCP must exclude them with `NotAction`, or it will block you from managing identities. The JSON under "In practice" shows the structure.

### Tag policies

Another Organizations policy type, **tag policies**, defines which tag keys and values are allowed, for example that `environment` must be `prod`, `test` or `dev`. Alone, a tag policy reports non-compliant tags rather than blocking resource creation, so teams combine it with other controls when they need enforcement.

Tag policies are useful for cost reporting. If finance wants to split the bill by cost centre, the tag key must be spelled the same way everywhere. A tag policy defines `CostCentre` once with its capitalisation and allowed values, and then reports every resource that uses `costcentre` or `cost-center` instead. Enforcement of tags at creation time is a separate step, done with an SCP or other controls, so do not assume a tag policy alone will stop a mislabelled resource.
### AWS Config checks configuration

**AWS Config** continuously records the configuration of your resources and evaluates it against **rules**. A managed rule such as `required-tags` checks that resources carry the tags you name. Config is **detective**: it tells you after the fact that a resource is non-compliant. It can start a fix through Systems Manager Automation, but it does not stop the resource being created in the first place. A **conformance pack** is a bundle of Config rules and remediation actions, which makes it the counterpart of an Azure initiative.

### Comparing the two clouds

The mapping is rough, but useful when you move between them. Management groups correspond to OUs. An SCP is similar in spirit to Azure Policy with Deny, because both stop things before they happen. AWS Config rules are closer to Azure Policy with Audit, because both report. There are real differences too. An SCP limits permissions and has no idea about resource properties such as a tag or SKU, while Azure Policy examines the resource itself. A single Azure assignment can both block and fix, while on AWS those jobs belong to separate services. AWS Control Tower combines these pieces into a governed multi-account setup, as the Azure landing zone does.

### Planning an SCP rollout

The safe order is the same as in Azure. Write the SCP, attach it to a test OU holding one test account, sign in as a user there and confirm that it blocks what you intended and nothing else, then move up the tree. Keep a copy of the default `FullAWSAccess` policy attached, because removing it without a replacement makes all actions in the member accounts fail.

Also read the denial message when a test fails. An action refused by an SCP reports an explicit deny in an SCP, which tells you the guardrail did its job and the user's own permissions are not the problem. Keep a note of each SCP, its purpose and the ticket that requested it, because, like Azure exemptions, an unexplained rule becomes something nobody dares to change.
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

### Key ideas

- AWS Organizations groups accounts into OUs under a root, and policies attach to the root, an OU or an account.
- An SCP sets the maximum permissions and never grants any. An action needs both the SCP and an IAM policy to allow it.
- SCPs affect member accounts, including their root users, but not the management account or service-linked roles.
- A region-restricting SCP uses `aws:RequestedRegion` and must exclude global services with `NotAction`.
- Tag policies define allowed tags and report non-compliance.
- AWS Config records configuration and checks rules after the fact. A conformance pack bundles rules.
- Roughly: management groups are like OUs, Deny is like an SCP, and Audit is like Config rules.
- Test an SCP on a small OU before the root, and do not remove `FullAWSAccess` without a replacement.

### Key terms
- **Service control policy (SCP)**: an Organizations policy that sets the maximum permissions for accounts.
- **Organizational unit (OU)**: a group of AWS accounts in an organization.
- **AWS Config**: a service that records resource configuration and checks it against rules.
- **Conformance pack**: a bundle of Config rules and remediation actions.

## Lesson 5: Measuring compliance

Setting a rule is the beginning. Your manager, an auditor or a security lead will soon ask: how many of our resources follow it, which ones do not, and is it getting better? A rule you cannot measure is only a hope. This lesson explains how Azure Policy reports compliance, how to read the numbers honestly, and how to turn a report into action, with the AWS equivalent at the end.

### What Azure Policy reports

For every assignment, Azure Policy records a compliance state for each resource it evaluates. The main states are `Compliant`, `NonCompliant`, `Exempt` (covered by an exemption) and `Not started` (not yet evaluated). The **compliance percentage** of a policy is the compliant resources divided by the resources evaluated, and an initiative combines the results of its policies.

You read this in the portal under Policy, then Compliance, which lists each assignment and its percentage. Selecting an assignment lets you drill down to the individual non-compliant resources and the reason each one fails. From the command line the same data is available with `az policy state`.

### When the numbers are ready

New administrators often read the compliance page straight after creating an assignment and find it empty or incomplete. Evaluation happens when resources change and on a full cycle about every 24 hours, so the picture takes time to build. You do not have to wait for the cycle: you can start an on-demand scan of a scope, and then read the summary once it completes. Until then, a low or missing percentage tells you nothing.

The same applies when you change the rule. Updating a definition or adding a resource changes the evaluation, and results lag behind for a short time. When you report numbers to someone, say when the last scan finished, so they know whether the figure is current or still settling.
### From a score to a list of actions

A percentage on its own does not fix anything. "We are 87% compliant" invites the question "with what?". A more useful report names the scope, the assignments, the non-compliant resources grouped by owner (the `owner` tag helps here), and a date by which each will be fixed. People act on a list with their name on it.

Imagine the policy "storage accounts must disable public network access" is in Audit mode on a subscription. The report shows fourteen non-compliant accounts, nine of them owned by one team. You send that team their list, agree a fix date, and check again after the next scan. When the count is down to a few exceptions that you have covered with exemptions, you switch the effect to Deny so that no new violation can appear.

### Keep reporting after you enforce

Reaching Deny does not end the job. Drift, which is change over time that moves a resource out of line, still happens, for example through resources that were created before the rule. Exemptions expire and need review. And a 100% score proves only that the resources match the rules you wrote, not that the environment is secure. Treat the score as a signal and keep asking whether the rules cover the right things.

Exemptions deserve their own line in every report, because an exempt resource is not the same as a compliant one. Count them, list the nearest expiry dates, and say who owns each. A report with 100% compliance and fifty permanent exemptions describes a very different environment from one with 100% and none.
### Compliance on AWS

AWS Config shows compliance per rule and per resource. For many accounts and regions, an **aggregator** collects the results into one view so that a central team can see the whole organization. The report you hand to a manager has the same shape as in Azure: scope, rules, non-compliant resources with owners, and what you plan to do next.

In Config, a resource is evaluated against each rule and is shown as compliant or non-compliant, and you can open any non-compliant resource to see its configuration history, which helps you find when and why it changed. An aggregator is set up in a central account that is authorised to collect data from the others, so team members in other accounts do not have to send you screenshots.

Both clouds can also send compliance changes to alerting tools, so that a new violation reaches the owning team the same day, instead of waiting for the next monthly report. Start with the few rules that matter most, such as public storage, and add alerts as your team learns what it can act on.
### Writing the report for a ticket

When a change ticket asks for evidence, give a short factual summary: the scope, the assignments, the compliant percentage before and after, the exceptions you granted with their expiry dates, and the date when Deny takes effect. Avoid any claim you cannot back with the data, such as saying the environment is now secure.

Attach the supporting query or screenshot so that a reviewer can repeat your check. For example, state the command that produced the list of non-compliant resources and the time it ran. A reviewer who can reproduce your numbers trusts them far more than one who has to take your word.

Finally, keep the old reports. Comparing this month's figures with last month's shows whether your effort is working, and it gives you evidence for the next conversation about priorities.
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

### Key ideas

- Azure Policy records a compliance state for each resource: `Compliant`, `NonCompliant`, `Exempt` or `Not started`.
- The compliance percentage is compliant resources divided by resources evaluated, and an initiative combines its policies.
- The Compliance page drills down from an assignment to each non-compliant resource and its reason.
- Evaluation runs on resource changes and about every 24 hours, and you can start a scan on demand.
- Useful reports list non-compliant resources by owner with a deadline. A bare score is not enough.
- Move from Audit to Deny once few violations remain, and keep reporting afterwards because of drift and expiring exemptions.
- In AWS, Config reports compliance per rule, and an aggregator collects results across accounts and regions.

### Key terms
- **Compliance state**: whether a resource meets an assignment's rule.
- **Compliance percentage**: the share of evaluated resources that are compliant.
- **Drift**: change over time that moves a resource out of compliance.
- **Aggregator**: an AWS Config feature that collects compliance data from many accounts and regions.

## Lesson 6: Policy exemptions, deployIfNotExists and policy as code

Lesson 3 showed how to assign a policy and remediate existing resources. Running governance for more than a few weeks raises three further needs. Sometimes one resource really must be allowed to break a rule for a while. Some rules should fix problems automatically instead of only reporting them. And the rules themselves need to be managed as carefully as any other code, so that a change to a policy is reviewed before it can block your colleagues. This lesson covers exemptions, the two self-fixing effects, and policy as code.

### Exemptions: not this one, for now

An **exemption** excludes a resource, or a scope, from one policy assignment while the assignment stays in force for everyone else. It is a separate Azure resource, so it has an owner, a description and an audit trail, which makes it much better than quietly editing the rule.

Each exemption has a **category**. **Waiver** means the resource does not meet the rule and the owner has been allowed to leave it that way for now. **Mitigated** means the rule's intent is met by other means, for example a storage account that must have public access for a public website but is protected by other controls. Exempt resources appear in the compliance report as `Exempt`, not as compliant, and Azure can show what their state would be without the exemption.

Always set an **expiry date** with `expiresOn`, and put the ticket number and reason in the description. When the date arrives the exemption stops applying, though the record is kept. An exemption without an end date is a permanent hole that nobody reviews. Make reviewing exemptions a regular job: sort them by expiry date and, for each one nearing its date, either fix the resource or renew the exemption with a new ticket.

### Modify and deployIfNotExists: rules that fix things

Audit only reports. Two effects repair. **Modify** adds, replaces or removes properties on a resource, most often to add a missing tag at creation time. **DeployIfNotExists** (written `deployIfNotExists` in definitions) checks a resource and, when a required related resource is missing, deploys it. Examples are a diagnostic setting for every Key Vault that sends logs to your workspace, or a monitoring agent on every VM.

Both run as a **managed identity** on the assignment, not as the person who created the resource. The definition lists the roles the fix needs in `roleDefinitionIds`, and the identity must hold those roles at the assignment scope. Without them, the deployment fails with an authorization error and the resource stays non-compliant. The portal grants the roles for you when you assign. With the CLI you grant them yourself, and if a definition's roles change later, you must grant the new roles manually.

These effects act on new and changed resources automatically. Resources that already existed are fixed only when you run a remediation task, as lesson 3 explained. Run it for a small scope first and read the results before using it on the whole subscription.

### Policy as code

Policy is powerful, and editing it by hand in the portal is risky: a typo in a Deny rule at the top of the tree can stop every team. **Policy as code** means the definitions, initiatives, assignments and exemptions are files in Git, changed by pull request and deployed by a pipeline, as module 55 described for other infrastructure. You get review before a change, a history of who changed what, a test stage and an easy rollback. Microsoft recommends managing Azure Policy resources as code with manual review of changes.

A tidy repository separates definitions, initiatives, assignments and exemptions into folders, so that the pipeline can deploy them in order, because an assignment cannot exist before the definition it refers to. Keep exemptions in code as well, so each one is visible in review and its expiry date is in the file.

### A safe rollout, start to finish

Combine the lessons into one routine. Test a new policy in a sandbox subscription. Assign it to production with Audit or `DoNotEnforce`. Read the compliance results, fix or exempt what appears, and warn the owners. Only then move to Deny or to a remediating effect, and keep the code in Git as the source of truth. If someone edits a policy in the portal while the repository says otherwise, Git no longer describes what is enforced, so make the pipeline the only route.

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

### Key ideas

- An exemption excludes a resource or scope from one assignment. It is a separate resource with an owner, a reason and a record.
- Waiver means the rule is knowingly not met. Mitigated means the intent is met another way. Both show as Exempt in reports.
- Always set an expiry date and name the ticket, and review exemptions regularly.
- Modify changes properties such as tags. deployIfNotExists deploys a missing related resource, such as a diagnostic setting.
- Both effects run as the assignment's managed identity, which needs the roles listed in `roleDefinitionIds`.
- They fix new and changed resources automatically. Existing resources need a remediation task.
- Policy as code keeps definitions, initiatives, assignments and exemptions in Git, reviewed by pull request and deployed by a pipeline.
- Roll out in order: sandbox, Audit or `DoNotEnforce`, read results, then enforce.

### Key terms
- **Exemption**: a record that excludes a resource or scope from an assignment, with a category and an optional expiry.
- **Waiver**: an exemption category for a rule that is knowingly not met.
- **Mitigated**: an exemption category for a rule whose intent is met another way.
- **Policy as code**: managing policy definitions, assignments and exemptions as files in version control.

## Lesson 7: Moving from Blueprints to template specs and deployment stacks

Older Azure environments often contain **Azure Blueprints**. Someone packaged a set of governance resources (role assignments, policy assignments, templates and resource groups) into a blueprint and assigned it to subscriptions. Microsoft has now announced that Blueprints will be retired on 31 January 2027, with a phased retirement that began on 31 July 2026. If you inherit one, or if an old guide tells you to use it, you need to know what replaces it and how to move. By the end of this lesson you can explain what template specs and deployment stacks are, and how together they cover the old pattern.

### What Blueprints did

A blueprint was a versioned package that could be assigned to a subscription in one operation. It combined resource groups, ARM templates, policy assignments and role assignments, and it kept a link between the definition and what was deployed. It could also lock the resources it created. That made it popular for setting up a new governed subscription the same way every time.

Microsoft points teams to two replacements, and in its migration guidance recommends deployment stacks in particular, together with template specs. Neither is a one-to-one copy. Each takes over part of the job, and you combine them with policy.

### Template specs: a shared, versioned template

A **template spec** is an Azure resource that stores a template. You write the template in Bicep or ARM JSON (Bicep compiles to ARM), publish it as a **version** such as `1.0`, and others deploy it by referring to the template spec instead of holding the file. The people who deploy need permission to read the template spec, not access to your source repository.

Because a template spec is an ordinary Azure resource, Azure RBAC decides who can read and deploy it (module 11), and you can keep your approved templates in one central subscription for the whole organization. This replaces the "library of approved packages" idea. It does not store secrets, so pass those at deployment time from Key Vault.

Versions matter. Publishing `1.0` and later `1.1` lets teams stay on the version they tested while you release an improvement, and it lets you see which version each environment uses. Treat a published version as final and publish a new one for every change.
### Deployment stacks: remembering what was deployed

An ordinary deployment forgets. Once the resources exist, nothing in Azure remembers which template created them, and removing a resource from the template does not remove it from Azure. A **deployment stack** deploys a template and then keeps track of the resources it manages as a unit.

This gives two abilities that Blueprints users relied on. The first is **cleanup**. The stack's `action on unmanage` setting says what happens to a resource that was in the template and later removed from it: `detachAll` leaves the resources alone, `deleteResources` deletes the resources, and `deleteAll` deletes the resources and the resource groups. The second is protection. **Deny settings** stop most people from changing or deleting the stack's resources outside the stack. The mode `denyDelete` blocks deletion, and `denyWriteAndDelete` blocks changes as well. You can exclude named principals, such as your pipeline identity, so that the pipeline can still update the stack.

A stack can be scoped to a resource group, a subscription or a management group. A resource group stack is the simplest to start with. It tracks the resources in that group that came from the template, and the portal shows the stack's managed resources, so you always know which things belong to which deployment.
### How they replace a blueprint

Put the pieces together. The approved baseline is written in Bicep, including role assignments and policy assignments, which are ordinary resources in a template. A template spec holds the approved, versioned template. A deployment stack deploys it to each subscription or resource group and protects it. Azure Policy (lessons 2 and 3) keeps enforcing the rules afterwards. The old Blueprint's single assignment becomes a pipeline run that deploys a stack, with Git history and review you did not have before.

### Migrating safely

Moving off Blueprints is a rebuild, not a button. List what each blueprint assigns, express it in Bicep, run a what-if in a sandbox, publish it as a template spec and deploy it as a stack in a test subscription. Keep the old blueprint assignment until the stack matches it. Start with `detachAll` while you learn, because `deleteAll` removes things when a resource disappears from the template, and you want to see what that means before it happens in production.

Plan the cutover for each subscription separately and record what you did. Because the Blueprints assignment kept a link between the blueprint and the subscription, you should also check whether the old assignment locked any resources, and make sure the stack's deny settings give the same protection before you remove the old lock. Do the work well before the retirement date, because the retirement is phased and parts of the service stop working earlier.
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

### Key ideas

- Azure Blueprints packaged role assignments, policy assignments, templates and resource groups. It will be retired on 31 January 2027.
- Template specs and deployment stacks replace it. Microsoft recommends deployment stacks for the migration.
- A template spec stores a versioned Bicep or ARM template as an Azure resource, deployed by reference and controlled by RBAC.
- A deployment stack deploys a template and tracks its resources as a unit.
- `action on unmanage` decides what happens to resources removed from the template: detach, delete resources, or delete resources and resource groups.
- Deny settings (`denyDelete`, `denyWriteAndDelete`) protect stack resources, and you can exclude the pipeline identity.
- Role and policy assignments go in the template. Azure Policy keeps enforcing the rules.
- Migrate by rebuilding in Bicep and testing in a sandbox, keeping the blueprint until the stack matches.

### Key terms
- **Azure Blueprints**: the older packaged governance service, deprecated and being retired.
- **Template spec**: a versioned template stored as an Azure resource and deployed by reference.
- **Deployment stack**: a managed group of resources deployed from one template, with optional protection and clean-up.
- **Deny settings**: stack rules that block deletion or changes to the stack's resources outside the stack.
