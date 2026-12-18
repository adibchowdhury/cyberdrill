# Module 58: Enterprise Landing Zones and Management Group Design

A landing zone is the prepared ground a company builds before it puts workloads in the cloud: the structure, network, identity, policy and monitoring that every new project inherits. This module covers the design areas, how to lay out management groups, how to create subscriptions on demand, how to set guardrails with policy, and how AWS does the same job with Control Tower.

## Lesson 1: Azure landing zone design areas

Starting a company's cloud estate without a plan leads to a tangle that is costly to fix. The Azure landing zone guidance breaks the plan into design areas.

### Key ideas
- A **landing zone** is an environment, already configured for security, networking, governance and operations, where workloads can be deployed safely.
- Microsoft's Cloud Adoption Framework describes eight **design areas**:
  1. Billing and Microsoft Entra tenant
  2. Identity and access management
  3. Resource organization
  4. Network topology and connectivity
  5. Security
  6. Management
  7. Governance
  8. Platform automation and DevOps
- There are two kinds of landing zone. **Platform landing zones** hold shared services: identity, connectivity and management. **Application landing zones** are subscriptions where workload teams run their applications.
- The platform team owns the first kind. Application teams get the second kind, with guardrails already in place.
- A reference implementation exists as a **portal accelerator**, as **Bicep** and as **Terraform** (built on Azure Verified Modules). These deploy a tested starting design that you then adapt.
- Not every design decision is technical. Billing structure, who may create subscriptions and who owns the platform are decisions people must make first.
- Design for **scale and change**: it is far easier to start with a structure than to move live workloads later.

### In practice
- Turn each design area into questions to answer for your organization, for example:
  - Tenant: one tenant or several? Who is a Global Administrator, and how are those accounts protected?
  - Identity: which groups map to which roles? How is privileged access granted?
  - Network: hub-and-spoke or virtual WAN? What IP ranges are reserved so they never overlap?
  - Governance: which policies must apply everywhere?
- Write the answers in a short design document that the platform team keeps in Git.
- Compare a proposed design with the reference. Note each deviation and why it exists.
- Check the current guidance before you deploy a reference implementation, because it is updated often.

### Common mistakes
- Treating the landing zone as a one-time deployment instead of a product the platform team maintains.
- Skipping billing and tenant decisions, then discovering the structure does not match who pays.
- Copying the reference design without adapting it to the company's size and rules.
- Putting platform services and workloads in the same subscription.

### Key terms
- **Landing zone**: a prepared cloud environment with security, networking and governance already set up.
- **Design area**: one topic that the landing zone design must answer.
- **Platform landing zone**: subscriptions that hold shared services.
- **Application landing zone**: a subscription prepared for a workload team.
- **Reference implementation**: a ready-made starting design for a landing zone.

## Lesson 2: Management group hierarchy

Management groups sit above subscriptions and let you apply policy and access once to many of them.

{{visual:management-group-inheritance}}

### Key ideas
- A **management group** is a container for subscriptions and other management groups. Azure Policy and RBAC assigned to a management group are **inherited** by everything under it.
- Every tenant has a **tenant root group**. Everything sits below it.
- Each management group or subscription has **one parent**. A hierarchy can be up to six levels deep, not counting the root level or the subscription level. A tenant can hold up to 10,000 management groups.
- The landing zone reference design uses this shape:
  - A top group for the organization, with beneath it:
  - **Platform**, holding **Identity**, **Management** and **Connectivity** subscriptions.
  - **Landing zones**, holding **Corp** (private, internally connected workloads) and **Online** (internet-facing workloads).
  - **Sandbox**, for experiments with loose rules and no connection to company networks.
  - **Decommissioned**, where retired subscriptions wait before deletion.
- **Design by policy needs, not by org chart.** Group subscriptions by the rules they share, such as security and compliance needs. Teams and reporting lines change often; policy needs change rarely.
- Keep the hierarchy **shallow**. Three or four levels are usually enough, and each level adds a place where a policy might surprise someone.
- Protect the hierarchy: you can set a **default management group** for new subscriptions, and require permission to create management groups, so new subscriptions do not appear unmanaged under the root.
- AWS compares closely: **AWS Organizations** with **organizational units (OUs)** play the role of management groups, and AWS accounts play the role of subscriptions.

### In practice
- Create a group and move a subscription into it:

```bash
az account management-group create \
  --name mg-contoso-corp \
  --display-name "Corp" \
  --parent mg-contoso-landingzones

az account management-group subscription add \
  --name mg-contoso-corp \
  --subscription <SUBSCRIPTION_ID>
```

- Show the tree with its children:

```bash
az account management-group show \
  --name mg-contoso \
  --expand --recurse
```

- Assign a role to a group of people at the management group, such as Reader for the security team on the whole `Landing zones` group, instead of assigning it subscription by subscription.
- Before moving a subscription, check what policies and roles it will inherit, as it may be affected immediately.

### Common mistakes
- Mirroring the organization chart, then reorganizing the hierarchy every time a team moves.
- Building seven levels deep and losing track of what applies where.
- Putting subscriptions directly under the tenant root group.
- Assigning access at a high level because it is convenient, giving too many people too much.
- Moving a production subscription into a stricter group without checking what it will break.

### Key terms
- **Management group**: a container above subscriptions used for policy and access.
- **Tenant root group**: the top management group of a tenant.
- **Inheritance**: rules at a parent applying to everything below it.
- **Sandbox**: an isolated area where people can experiment.
- **Organizational unit (OU)**: AWS Organizations' container for accounts.

## Lesson 3: Subscription vending

Waiting weeks for a new subscription slows teams down and encourages them to share one. Subscription vending creates a ready-to-use subscription on request.

### Key ideas
- **Subscription vending** is an automated process that produces a new, fully configured subscription for a team.
- A typical flow: a team **requests** a subscription (a pull request or a form) → the request is **approved** → the platform **creates** the subscription → it is **placed** in the correct management group → a **baseline** is applied → the team receives access.
- Creating a subscription programmatically uses a **subscription alias** and a **billing scope** (for example an Enterprise Agreement enrollment account or a Microsoft Customer Agreement invoice section). The identity doing it needs permission on that billing scope.
- The **baseline** usually includes: tags (owner, cost center, environment), a budget and alerts, RBAC for the owning team, diagnostic settings to the central workspace, and, for Corp, a virtual network peered to the hub with a non-overlapping address range.
- Placing the subscription in a management group means it **inherits policy** immediately, so it is compliant from the first minute.
- A Verified Module for this exists as a **pattern module** (`avm/ptn/lz/sub-vending` in Bicep). Many organizations drive it from a Git repository: one file per subscription, and merging the pull request creates it.
- The result is **self-service with guardrails**: teams move quickly and the platform team does not become a bottleneck.
- AWS compares with **Account Factory** in Control Tower (next lesson).

### In practice
- Create a subscription from the CLI using a billing scope (the scope string is specific to your agreement; use your own):

```bash
az account alias create \
  --name sub-app-orders-prod \
  --display-name "app-orders-prod" \
  --billing-scope "<BILLING_SCOPE_ID>" \
  --workload Production
```

- Move it into the right group, then apply the baseline from code:

```bash
az account management-group subscription add \
  --name mg-contoso-corp \
  --subscription <NEW_SUBSCRIPTION_ID>
```

- A request file in Git, read by the vending pipeline:

```yaml
name: app-orders-prod
managementGroup: corp
environment: prod
owner: orders-team@contoso.example
costCenter: CC-1042
network:
  addressSpace: 10.20.4.0/24
budgetMonthly: 2000
```

- Verify the result: the subscription is in the right group, policy shows as compliant, the budget exists and the owners can sign in.

### Common mistakes
- Creating subscriptions by hand, each slightly different.
- Overlapping IP ranges because nobody tracked what was allocated.
- Giving the vending identity far more permission than it needs.
- No approval step, leading to a sprawl of subscriptions nobody owns.
- Forgetting to remove a subscription's access and resources when it is retired.

### Key terms
- **Subscription vending**: automated creation of new, configured subscriptions.
- **Subscription alias**: the resource used to create a subscription through code.
- **Billing scope**: the part of the billing account a new subscription is charged to.
- **Baseline**: the standard settings applied to every new subscription.
- **Self-service**: letting teams get what they need without waiting on a person.

## Lesson 4: Policy-driven guardrails at management group scope

Guardrails are rules that keep teams inside safe limits without asking permission each time. In Azure they are mostly Azure Policy assigned at management groups.

### Key ideas
- A **policy definition** describes a rule and an **effect**. An **assignment** applies it to a scope. An **initiative** (policy set) bundles several definitions.
- Common **effects**: **Audit** (report only), **Deny** (block a non-compliant request), **Modify** (change a property, such as adding a tag), **DeployIfNotExists** (deploy a missing companion resource, such as a diagnostic setting), **AuditIfNotExists**, and **Disabled**.
- Assign at the **management group**, so every current and future subscription below inherits the rule. This is why landing zones work.
- Different groups get different rules. For example: **allowed locations** everywhere; **deny public IP addresses** on Corp; **require diagnostic settings** across Platform and Landing zones; **minimal rules** in Sandbox.
- **Roll out gradually**: begin with **Audit** to see what would break, fix or exempt the findings, then switch to **Deny**.
- **DeployIfNotExists** and **Modify** need a **managed identity** with the right role to make changes. Existing resources are fixed by a **remediation task**, since these effects apply to new or updated resources by default.
- An **exemption** records a justified, time-limited exception instead of weakening the policy for everyone.
- Policy is not the same as **RBAC**. RBAC controls what a person is allowed to do. Policy controls what the **resource** is allowed to look like, even for an Owner.
- AWS compares with **service control policies (SCPs)** on OUs, which set the maximum permissions for accounts, and with **AWS Config rules** that detect non-compliant resources.

### In practice
- Assign the built-in "Allowed locations" policy to a management group. Look up the definition ID first and use your own list of regions:

```bash
az policy assignment create \
  --name allowed-locations \
  --display-name "Allowed locations" \
  --scope /providers/Microsoft.Management/managementGroups/mg-contoso-landingzones \
  --policy e56962a6-4747-49cd-b67b-bf8b01975c4c \
  --params '{"listOfAllowedLocations":{"value":["westeurope","northeurope"]}}'
```

- See compliance for the group:

```bash
az policy state summarize \
  --management-group mg-contoso-landingzones
```

- Fix existing non-compliant resources for a DeployIfNotExists policy:

```bash
az policy remediation create \
  --name fix-diagnostics \
  --policy-assignment <ASSIGNMENT_ID> \
  --management-group mg-contoso-landingzones
```

- Store assignments in Bicep or Terraform in the platform repository, and change them only by pull request.
- Give application teams a way to **request an exemption** with an owner and an expiry date.

### Common mistakes
- Switching straight to Deny and breaking teams' deployments without warning.
- Assigning every policy at the root, where a mistake affects the whole company.
- Forgetting the managed identity's role, so DeployIfNotExists silently does nothing.
- Never reviewing exemptions, which become permanent holes.
- Treating compliance as someone else's problem instead of publishing the dashboard to the teams.

### Key terms
- **Policy definition**: a rule with a condition and an effect.
- **Initiative**: a group of policy definitions assigned together.
- **Effect**: what policy does when a resource matches, such as Audit or Deny.
- **Remediation task**: a job that brings existing resources into compliance.
- **Exemption**: an approved exception to a policy for a resource or scope.

## Lesson 5: AWS Control Tower and account factory compared

AWS solves the same problem in different words. Knowing both lets you move between clouds and compare designs.

### Key ideas
- **AWS Organizations** groups AWS accounts into **organizational units (OUs)** under a **management account**. It is the equivalent of management groups, with accounts in place of subscriptions.
- **AWS Control Tower** sets up a **landing zone** on top of Organizations, with a **home Region**, governed Regions, and ready-made accounts:
  - A **Log Archive** account for central logs (CloudTrail and Config).
  - An **Audit** account for security and compliance access.
  - A **Security** OU holding those two, and often a **Sandbox** OU for experiments.
- **Controls** (once called guardrails) are the policy layer. **Preventive** controls use **service control policies (SCPs)** to block actions. **Detective** controls use **AWS Config rules** to report non-compliance. **Proactive** controls check CloudFormation templates before deployment.
- **Account Factory** provisions new accounts that arrive enrolled in Control Tower with baselines and controls. **Account Factory for Terraform (AFT)** does the same from a Git-driven pipeline, which parallels subscription vending.
- **IAM Identity Center** gives people single sign-on to accounts, similar in role to Entra ID groups with RBAC.
- Differences matter: SCPs only **limit** what is allowed, they never grant access; Azure RBAC grants it. Azure Policy can **modify** and **deploy** resources, while SCPs only allow or block actions.

| Idea | Azure | AWS |
|---|---|---|
| Container for grouping | Management group | Organizational unit (OU) |
| Unit of billing and isolation | Subscription | Account |
| Preventive guardrail | Azure Policy (Deny) | Service control policy |
| Detective guardrail | Azure Policy (Audit) | AWS Config rule |
| Account or subscription vending | Subscription vending | Account Factory, AFT |
| Packaged landing zone | Azure landing zone accelerators | AWS Control Tower |

### In practice
- List the structure in AWS:

```bash
aws organizations list-roots
aws organizations list-organizational-units-for-parent --parent-id <ROOT_ID>
aws organizations list-accounts
```

- Example SCP that denies actions outside two Regions. It is a simplified teaching example: real policies exempt global services:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "DenyOutsideApprovedRegions",
    "Effect": "Deny",
    "Action": "*",
    "Resource": "*",
    "Condition": {
      "StringNotEquals": {
        "aws:RequestedRegion": ["eu-west-1", "eu-central-1"]
      }
    }
  }]
}
```

- Decide with a short comparison: how are new accounts or subscriptions created, where are logs collected, who can change guardrails, and how are exceptions tracked?
- When a company uses both clouds, align the **intent** (every workload is logged, regions are limited, public exposure is blocked) and implement each with the native tool.

### Common mistakes
- Assuming an SCP gives a user a permission. It only sets the ceiling.
- Using the management account to run workloads instead of keeping it for administration only.
- Writing an SCP that blocks global services and locking teams out.
- Building a different, unmatched set of rules in each cloud with no shared standard.
- Customizing a Control Tower landing zone outside its supported process, which can cause drift.

### Key terms
- **AWS Organizations**: AWS's service for grouping and governing accounts.
- **Control Tower**: AWS's packaged landing zone with controls and account provisioning.
- **Service control policy (SCP)**: a rule setting the maximum permissions in an OU or account.
- **Account Factory**: Control Tower's way to create enrolled accounts.
- **AWS Config rule**: a check that reports whether resources meet a standard.
