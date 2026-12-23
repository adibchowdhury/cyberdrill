# Module 58: Enterprise Landing Zones and Management Group Design

A landing zone is the prepared ground a company builds before it puts workloads in the cloud: the structure, network, identity, policy and monitoring that every new project inherits. This module covers the design areas, how to lay out management groups, how to create subscriptions on demand, how to set guardrails with policy, and how AWS does the same job with Control Tower.

## Lesson 1: Azure landing zone design areas

Imagine a company called Contoso that has run a few Azure subscriptions for a year. One team created a subscription from a personal credit card, another put its test and production servers side by side, and nobody can say which network ranges are already used. Adding the next fifty projects on top of that is where the real trouble starts. A landing zone is the answer: an Azure environment that is already set up for security, networking, governance and operations, so that a new workload can be deployed into it safely on its first day. This lesson explains what a landing zone is made of and the list of decisions you must make before you build one. By the end you should be able to name those decisions and say who normally owns each.

### Why a plan comes before the first workload

A subscription is the unit Azure bills and isolates, and a **tenant** is your organization's copy of Microsoft Entra ID, the directory that holds its users and groups. Anyone with the right to create subscriptions can create them anywhere, with any settings. That freedom is fine for one team and painful for twenty. Moving a live application to another subscription, changing its network ranges or reshaping who may sign in means downtime and risk, so the structure is far cheaper to get right at the start than to fix later.

The Cloud Adoption Framework is Microsoft's guidance for adopting Azure. Its Ready phase describes an **Azure landing zone** as a proven, flexible architecture for governing, securing and scaling an environment made of many subscriptions. It is not one resource. It is a set of decisions and the resources that carry them out.

### Platform landing zones and workload landing zones

The guidance splits a landing zone into two parts. The **platform landing zone** is the shared foundation. It holds the management group hierarchy (the next lesson) and the services every workload uses: connectivity such as the central network and firewall, identity services, and management tools such as the central log workspace. A **workload landing zone** is where a team runs its own application, inside the guardrails the platform sets. A workload is simply a collection of resources, code and data that together achieve a business outcome, for example Contoso's online ordering system.

In older material you will see the second part called an **application landing zone**. Current Microsoft documentation says workload landing zone. They mean the same thing, so recognise both names. Most organizations need only one platform landing zone per tenant, while each workload has its own workload landing zone, which can contain several subscriptions: for example one for development, one for test and one for production.

The split mirrors how people work. A small platform team owns the foundation and changes it carefully. Many workload teams own their applications and change them daily. Because the guardrails come from the platform, a workload team can move fast without asking permission for every network or policy question.

### The design areas

Before building anything, you work through a set of **design areas**: topics each of which needs a decision. Microsoft lists them as billing and Microsoft Entra tenant, identity and access management, resource organization, network topology and connectivity, security, management, governance, and platform automation and DevOps. Take them in turn using Contoso as the example.

Billing and tenant come first because they are hard to change. Which commercial agreement does Contoso have, who pays, and does it use one tenant? You need a commercial agreement for subscriptions to be created by code later, so this decision limits what you can automate. Identity and access comes next: which groups exist, who holds powerful roles such as Global Administrator, and how those accounts are protected. Resource organization covers the management group tree and how many subscriptions each workload gets.

Network topology decides how workloads connect to each other, to the internet and to the office. The two usual shapes are hub-and-spoke, where a central virtual network holds shared services and each workload peers to it, and Azure Virtual WAN, a managed service that does similar work. Reserving address ranges that never overlap is part of this decision. Security, management and governance are the ongoing areas: protecting the environment, monitoring and backing it up, and enforcing rules with Azure Policy. Platform automation and DevOps decides how all of the above is deployed from code instead of by hand.

### Accelerators and custom builds

You do not have to design everything from a blank page. Microsoft provides **accelerators**: templates that use infrastructure as code to deploy a reference design based on recommended practice. They exist as a portal-driven experience and as code in Bicep and Terraform, the latter built on Azure Verified Modules. For most organizations an accelerator is the fastest route. The alternative is a **custom build**, designed internally or with a partner.

An accelerator is a starting point, not an answer. Its default management groups and policies assume a particular kind of company. You compare your own answers to the design areas with what it deploys, and record each place you differ and why. The guidance changes often, so read the current version before each deployment.

### In practice

- Turn each design area into questions for your organization and write the answers in a short design document kept in Git. For example: one tenant or several? Which groups map to which roles? Which IP ranges are reserved? Which policies must apply everywhere?
- Assign an owner to each area. The platform team normally owns identity, network, management and governance for the shared foundation. Workload teams own what they deploy inside their subscriptions.
- When comparing your design with an accelerator, list each deviation with its reason. Review that list when the guidance is updated.
- Check the tenant before designing: `az account list --output table` shows which subscriptions you can already see, and `az account management-group list` shows whether a hierarchy exists.

### Common mistakes

- Treating the landing zone as a one-time deployment instead of a product the platform team keeps improving.
- Skipping billing and tenant decisions, then finding the structure does not match who pays.
- Deploying an accelerator unchanged without checking it against the company's size and rules.
- Putting shared platform services and workloads in the same subscription.

### Key ideas

- A landing zone is an environment prepared with security, networking, governance and operations before workloads arrive.
- The platform landing zone is the shared foundation; each workload landing zone is where a team runs its application within the platform's guardrails.
- Design areas are the decisions to make first: billing and tenant, identity, resource organization, network, security, management, governance, and automation.
- Accelerators give a tested starting design that you adapt, and the design should be kept in code and in a document.

### Key terms

- **Landing zone**: a prepared cloud environment with security, networking and governance already set up.
- **Design area**: one topic that the landing zone design must answer.
- **Platform landing zone**: the shared foundation of management groups and central services.
- **Workload landing zone**: the subscriptions where a workload team runs its application; older material calls it an application landing zone.
- **Accelerator**: a ready-made starting design for a landing zone, deployed with code or a portal experience.

## Lesson 2: Management group hierarchy

Contoso now has thirty subscriptions. The security team wants every one of them to allow only two Azure regions, and the auditors want one group of people to read all of them. Doing that subscription by subscription means thirty policy assignments and thirty role assignments, and a new subscription is missed the day it appears. A **management group** solves this: it is a container above subscriptions, and rules placed on it apply to everything inside. This lesson explains how the hierarchy works, which shape the landing zone uses, and how to choose groups that stay stable as the company changes.

### How inheritance flows down the tree

A management group can hold subscriptions and other management groups. Azure Policy assignments and Azure role-based access control (RBAC) role assignments made on a management group are **inherited** by every management group, subscription, resource group and resource beneath it. Assign the Reader role to the security team on one group and they can read everything under it. Assign a policy that limits regions and every virtual machine created below it must obey. Even a subscription owner cannot remove a policy assigned above their scope, which is why management groups are the right place for company-wide rules.

Follow the diagram below from the top down: watch which rule is assigned at which level and which boxes receive it.

{{visual:management-group-inheritance}}

Every tenant has one **root management group**, shown as the Tenant root group, whose ID equals the tenant ID. All other groups and all subscriptions sit under it, and it cannot be moved or deleted. New subscriptions land there by default. Because anything assigned at the root affects the whole tenant, Microsoft advises keeping assignments there to the "must have" minimum. By default nobody has access to the root group. A Global Administrator can elevate themselves to gain it, and then grant roles to others.

### Limits and rules of the tree

Each management group or subscription has exactly one parent, and a group can have many children. A tree can be up to six levels deep, not counting the root level or the subscription level, and one directory can hold up to 10,000 management groups. You will rarely come near either limit. The practical limit is understanding: every level is a place where a policy or role might apply without anyone remembering it, so three or four levels are normally enough.

Moving things needs permissions on several scopes. To move a subscription you need write permissions on the subscription itself, on its current parent group and on its new parent, with the exception that you do not need permissions on the root group. Owner on all of them is the simple case. Also note that Azure caches the hierarchy for up to 30 minutes, so the portal may be slow to show a move you just made.

### The shape the landing zone uses

The reference architecture gives a tested layout. Below the tenant root sits a top group for the organization, and below that:

- **Platform**, holding the shared subscriptions, usually Identity, Management and Connectivity (the reference design also shows Security).
- **Landing zones**, holding the workload subscriptions, split by what they need. **Corp** (called Internal in newer guidance) is for workloads connected privately to company networks. **Online** is for internet-facing workloads. Newer guidance also describes a **Local** group for workloads running on Azure Local hardware.
- **Sandbox**, for experiments, with loose rules and no connection to company networks.
- **Decommissioned**, where retired subscriptions wait before they are deleted.

The point of this shape is that each group's rules differ. Corp can forbid public IP addresses, Online allows them behind protections, Sandbox is cheap and isolated, and Platform is locked down tightly because everything depends on it.

Walk one workload through it. Contoso's internal payroll application only serves staff, so its subscription goes under Corp and inherits the ban on public IP addresses without anyone configuring it. The public ordering website goes under Online, where public endpoints are allowed but must sit behind a web firewall. A developer who wants to try a new service gets a subscription under Sandbox, with a small budget and no route to the company network, so a mistake there cannot reach anything important. When the payroll application is retired, its subscription moves to Decommissioned, where access is removed and it waits before deletion. Each placement is a single move, and the rules follow the subscription automatically.

AWS Organizations plays the same role as management groups. Accounts, the AWS unit of isolation and billing, sit in organizational units (OUs) under a root, and policies attached to an OU flow down to its accounts. Lesson 5 compares the two properly.

### Design by rules, not by the org chart

The most common design error is to copy the company's organization chart: one group per department. Departments merge, split and rename, and each reorganization forces you to move subscriptions and recheck policies. The better question is "which subscriptions need the same rules?" Group by security requirements, compliance obligations and connectivity. Those change rarely. A payments application and a public marketing site belong in different groups because their rules differ, even if one department runs both.

You can also control what happens when new subscriptions appear. Without settings, a new subscription lands directly under the root, unmanaged by anything you designed. Hierarchy settings on the root let you choose a default management group for new subscriptions and require specific permission to create management groups. Use them so nothing arrives unprotected.

### In practice

- Create a group under a parent and move a subscription into it. Group names are IDs and cannot contain spaces, so give the readable name with `--display-name`:

```bash
az account management-group create \
  --name mg-contoso-corp \
  --display-name "Corp" \
  --parent mg-contoso-landingzones

az account management-group subscription add \
  --name mg-contoso-corp \
  --subscription <SUBSCRIPTION_ID>
```

- Show the tree below a group, with all levels expanded. `--name` takes the group ID, never the display name:

```bash
az account management-group show \
  --name mg-contoso \
  --expand --recurse
```

- Assign Reader to the security team once on the Landing zones group instead of subscription by subscription.
- Before moving a subscription, list the policies and roles of the target group. The subscription inherits them at once and may stop working if it breaks a rule.

### Common mistakes

- Mirroring the organization chart, then reorganizing the hierarchy every time a team moves.
- Building seven levels in a design that only needs three, and losing track of what applies where.
- Leaving subscriptions directly under the tenant root group.
- Assigning access high in the tree for convenience, so too many people get too much.
- Moving a production subscription into a stricter group without checking what the inherited policies will break.
- Passing a display name where the command needs the group ID.

### Key ideas

- A management group holds subscriptions and other groups, and policy and RBAC assigned to it are inherited by everything below.
- One root group per tenant, one parent per item, up to six levels deep.
- The landing zone layout separates Platform from Landing zones (Corp and Online), with Sandbox and Decommissioned alongside.
- Group by shared rules, keep the tree shallow, and set a default group so new subscriptions are never unmanaged.

### Key terms

- **Management group**: a container above subscriptions used for policy and access.
- **Tenant root group**: the top management group of a tenant, whose ID is the tenant ID.
- **Inheritance**: rules at a parent applying to everything below it.
- **Sandbox**: an isolated area where people can experiment.
- **Organizational unit (OU)**: AWS Organizations' container for accounts.

## Lesson 3: Subscription vending

At Contoso a team that needs a new subscription files a ticket. Three weeks later a person creates one by hand, forgets the budget, picks a network range somebody else already uses and puts it under the wrong group. The team, tired of waiting, starts putting a second application in an old subscription. Both outcomes are bad: slow for the team and untidy for the platform. **Subscription vending** removes the person from the middle. A team asks, the request is approved, and automation creates a subscription that is already configured to the company's standard. This lesson explains the flow, what a vended subscription contains and what to watch for.

### Why subscriptions, not resource groups, are the unit

The landing zone approach treats the subscription as the main unit of workload management. Each subscription has its own limits, its own bill and its own access boundary, so giving each workload (and often each environment of a workload) its own subscription isolates problems and makes cost easy to see. Microsoft calls this subscription democratization. It only works if creating a subscription is cheap and quick, otherwise teams will avoid it. Vending makes it cheap.

Think of what the alternative costs. If Contoso's orders application, its reporting tool and a contractor's prototype all share one subscription, a runaway test can use up the limits the others need, one bill hides who spent what, and giving the contractor access means giving it to everything. Separate subscriptions make each of those problems disappear, provided that making them is routine.

### The vending flow, step by step

Three groups take part: a cloud center of excellence that sets the rules and the approval process, the workload team that asks, and the platform team that builds. A typical flow looks like this.

1. **Request.** The team submits a request, as a pull request on a file or a form in the company's service management tool. Intake collects what the platform needs: an owner, a budget, the expected network size and how critical and confidential the workload is.
2. **Approval.** The request is checked against the rules. Automating this step keeps it fast and leaves a record for auditors.
3. **Create.** A pipeline creates the subscription.
4. **Place.** The subscription is moved into the right management group. From that moment it inherits the group's policies, so it is compliant from its first minute.
5. **Baseline.** Standard settings are applied.
6. **Hand off.** The workload team receives access, then adjusts the budget and deploys.

The order matters. Placing the subscription before anything is deployed means policy is already in force when the first resource appears, so there is never a window when the subscription is ungoverned. Applying the baseline from code, not by hand, means the hundredth subscription is identical to the first, and when the standard changes you change it once and re-run it. The platform team keeps control from the moment of the request until handoff. After that, the workload team has freedom inside the guardrails, and the platform team remains responsible for governance and may later move the subscription to a different group if its needs change.

### Creating the subscription itself

Creating a subscription from code needs a commercial agreement, because the new subscription must be charged to something. In code you create a **subscription alias**, which is an Azure resource whose properties describe the new subscription, with a **billing scope** saying which part of the billing account pays. The scope depends on the agreement type, for example an enrollment account on an Enterprise Agreement or an invoice section on a Microsoft Customer Agreement. The identity running the pipeline needs the right role on that billing scope, and nothing more. You must also say whether the workload is Production or DevTest, since DevTest has lower charges under its own terms. Without a commercial agreement you can still automate everything about configuring a subscription, but a person has to create it. So a small company on a pay-as-you-go offer can still script the baseline, with a person clicking through the one creation step. Check which agreement you have during the billing design area, long before you build the pipeline, so you know which of these routes you are on.

### What the baseline contains

The baseline is the standard setup every vended subscription gets, applied from code so that no two differ. Think of it as what the workload team would otherwise forget, or do differently, on day one. A good baseline includes:

- **Tags** for owner, cost center and environment, used in cost reports.
- **A budget with alerts**, built from the request. A budget does not stop spending, it warns the owners before the limit is reached.
- **Role assignments**: a designated subscription owner and Microsoft Entra groups for the team, using least privilege. Workload identities should be managed identities so no secrets need storing.
- **Diagnostic settings** that send logs to the central workspace.
- **Networking** for subscriptions that need it: a virtual network peered to the hub with an address range that overlaps nothing else. Overlapping ranges cannot be routed together, so a range registry or an IP address management tool is worth using. The platform team should always create the virtual networks that peer to the hub, while workload teams may be allowed to create subnets.

Notice how these items answer the earlier problems. The tags and budget tell finance who spent what. The role assignments mean the owner can work immediately and nobody else can. The diagnostic settings mean the security team can see the subscription from the start rather than discovering later that logs were never collected. And the pre-planned network range means the new application can reach the hub without a renumbering project. The workload team then owns what it builds inside, and may raise the budget or add subnets, but the baseline itself stays under the platform team's control.

Microsoft publishes subscription vending modules for Bicep and Terraform that implement this, and many organizations drive them from a Git repository where one file describes one subscription and merging the pull request creates it.

### In practice

- Create a subscription alias from the CLI. The billing scope string belongs to your agreement; use your own:

```bash
az account alias create \
  --name sub-app-orders-prod \
  --billing-scope "<BILLING_SCOPE_ID>" \
  --display-name "app-orders-prod" \
  --workload Production
```

- Move the new subscription into its group, then let the pipeline apply the baseline:

```bash
az account management-group subscription add \
  --name mg-contoso-corp \
  --subscription <NEW_SUBSCRIPTION_ID>
```

- A request file the pipeline might read (the format is a design choice, not a standard):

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

- Verify the result: the subscription is in the right group, policy shows compliant, the budget exists and the owners can sign in.

### Common mistakes

- Creating subscriptions by hand, each slightly different.
- Overlapping IP ranges because nobody tracked what was allocated.
- Giving the vending identity far more permission than it needs.
- Having no approval step, which leads to subscriptions nobody owns.
- Forgetting to remove access and resources when a subscription is retired.

### Key ideas

- Subscription vending turns a request into a ready, governed subscription through automation.
- The flow is request, approve, create, place in a management group, apply a baseline, hand off.
- Creating a subscription in code needs a subscription alias and a billing scope under a commercial agreement.
- The baseline covers tags, budget, access, logging and networking, so teams get speed and the platform keeps its guardrails.

### Key terms

- **Subscription vending**: automated creation of new, configured subscriptions.
- **Subscription alias**: the resource used to create a subscription through code.
- **Billing scope**: the part of the billing account a new subscription is charged to.
- **Baseline**: the standard settings applied to every new subscription.
- **Self-service**: letting teams get what they need without waiting on a person.

## Lesson 4: Policy-driven guardrails at management group scope

Contoso has a rule: workloads may run only in West Europe and North Europe. A written rule in a handbook gets broken by accident within a month. A guardrail that the platform enforces cannot be broken by accident. In Azure, guardrails are mostly **Azure Policy** assigned at management groups, so they cover every subscription now and in future. This lesson explains how a policy is built, what its effects do, how to roll one out without breaking teams, and how policy differs from permissions.

### Definitions, assignments and initiatives

A **policy definition** is a rule: a condition and an effect. "If a resource's location is not in this list, then deny" is a definition. A definition does nothing until it is **assigned** to a scope, such as a management group, a subscription or a resource group. Many definitions with one purpose can be bundled into an **initiative**, also called a policy set, which is assigned as one unit. Azure ships many built-in definitions, and you write your own when none fits. Assigning at a management group is the point of the design: every subscription below inherits the rule, including ones created tomorrow.

Rules at different scopes combine. Each assignment is evaluated on its own and the result is the most restrictive combination, so a resource is blocked if any applicable deny rule blocks it. A lower scope can never loosen a rule set above it, except through a formal exemption.

### What each effect does

The effect decides what happens when a resource matches. The ones you meet most:

| Effect | What it does |
| --- | --- |
| Audit | Allows the resource and marks it non-compliant in reports |
| Deny | Blocks a create or update request that breaks the rule |
| Modify | Changes properties during a request, for example adding a missing tag |
| DeployIfNotExists | Deploys a companion resource when it is missing, such as a diagnostic setting |
| AuditIfNotExists | Reports when a companion resource is missing, without deploying it |
| Disabled | Turns the rule off while keeping the assignment |

Azure supports more effects than these, such as append and denyAction. Azure Policy evaluates disabled first, then append and modify, then deny, then audit, and the "if not exists" effects after the resource has been created.

Different groups get different rules. Allowed locations might apply to the whole organization, a ban on public IP addresses to Corp only, a requirement for diagnostic settings to Platform and Landing zones, and almost nothing to Sandbox.

### Rolling a policy out without breaking teams

Switching a deny policy on at once can break pipelines that were working yesterday. The safe sequence has four steps. First assign the policy with the Audit effect, which blocks nothing. Second, read the compliance results and see what would have been blocked. Third, fix those resources, or grant a time-limited **exemption** where a real reason exists, recording the owner and an expiry date. Finally switch to Deny and tell the teams beforehand. An exemption is better than weakening the rule for everyone, because it is visible and it ends.

Consider how this looks in practice at Contoso. The platform team assigns "require a cost-center tag" with Audit on a Friday. On Monday the compliance view lists forty untagged resources across six teams. The platform team messages the owners, a Modify policy is added to copy the tag from the resource group when it is missing, and a remediation task fixes the old resources. Two weeks later the rule switches to Deny for anything the Modify policy cannot fix. Nobody was surprised, and nobody's deployment broke without warning.

Modify and DeployIfNotExists need extra care. They change resources, so the assignment needs a **managed identity** with a role that permits those changes. Without it they silently fail to fix anything. They also apply by default only to resources created or updated after the assignment, so older resources stay non-compliant until you run a **remediation task**, a job that applies the policy to existing resources.

### Policy is not permission

New learners often mix up Azure Policy and RBAC. RBAC answers "may this person do this action?" Policy answers "may this resource look like this?" An Owner has every permission, yet policy still blocks them from creating a virtual machine in a forbidden region. The two work together: RBAC limits who acts, policy limits what they may produce.

This is why a landing zone needs both. Role assignments on the management groups decide which people and groups can work where. Policy assignments on the same groups decide what any of them can build there, however powerful their role. If you only had RBAC, a trusted administrator could still create a public database by mistake. If you only had policy, nobody would be controlling who can sign in and act at all.

AWS has its own pair of tools for this job. **Service control policies (SCPs)** on OUs set the maximum permissions of the accounts below, and **AWS Config rules** detect non-compliant resources. The next lesson places these side by side with the Azure ones.

### In practice

- Assign the built-in Allowed locations policy to the Landing zones group. Look up the definition ID and use your own regions; the ID below is the one Microsoft documents for the built-in definition, so confirm it in your tenant:

```bash
az policy assignment create \
  --name allowed-locations \
  --display-name "Allowed locations" \
  --scope /providers/Microsoft.Management/managementGroups/mg-contoso-landingzones \
  --policy e56962a6-4747-49cd-b67b-bf8b01975c4c \
  --params '{"listOfAllowedLocations":{"value":["westeurope","northeurope"]}}'
```

- Summarize compliance for the group:

```bash
az policy state summarize \
  --management-group mg-contoso-landingzones
```

- Fix existing resources for a DeployIfNotExists policy with a remediation task:

```bash
az policy remediation create \
  --name fix-diagnostics \
  --policy-assignment <ASSIGNMENT_ID> \
  --management-group mg-contoso-landingzones
```

- Keep assignments in Bicep or Terraform in the platform repository and change them only through pull requests. Give teams a way to request an exemption with an owner and an expiry date.

### Common mistakes

- Switching straight to Deny and breaking teams' deployments without warning.
- Assigning every policy at the root, where a mistake affects the whole company.
- Forgetting the managed identity's role, so DeployIfNotExists silently does nothing.
- Never reviewing exemptions, which then become permanent holes.
- Treating compliance as someone else's problem instead of sharing the compliance results with the teams.

### Key ideas

- A definition is a rule and an effect; an assignment applies it to a scope; an initiative bundles several.
- Assigned at a management group, a policy covers every current and future subscription below it.
- Roll out with Audit first, fix or exempt, then Deny; Modify and DeployIfNotExists need a managed identity and a remediation task for existing resources.
- Policy limits what a resource may look like, RBAC limits who may act, and an Owner is still bound by policy.

### Key terms

- **Policy definition**: a rule with a condition and an effect.
- **Initiative**: a group of policy definitions assigned together.
- **Effect**: what policy does when a resource matches, such as Audit or Deny.
- **Remediation task**: a job that brings existing resources into compliance.
- **Exemption**: an approved, time-limited exception to a policy for a resource or scope.

## Lesson 5: AWS Control Tower and account factory compared

Suppose Contoso buys a company that runs everything in AWS. The platform team must now apply the same ideas, a tidy hierarchy, quick creation of new accounts and enforced rules, in a cloud with different names for them. The ideas carry over; the tools differ. This lesson walks through the AWS building blocks and then compares them with what you learned for Azure, so you can design for either and spot where the two behave differently.

### Organizations, OUs and the management account

**AWS Organizations** groups AWS accounts. An AWS account is the unit of isolation and billing, like an Azure subscription. Accounts are placed in **organizational units (OUs)** under a root, and the organization is run from one **management account**, which pays the bills and administers the structure. Like the Azure tenant root, the management account is powerful, so you keep workloads out of it and use it only for administration. Policies attached to an OU apply to every account beneath it, as with management groups.

### What Control Tower adds

Building a multi-account structure by hand takes many steps, so AWS offers **AWS Control Tower**, which orchestrates Organizations, AWS Service Catalog and IAM Identity Center to set up a **landing zone** for you. It is the nearest thing to an Azure landing zone accelerator. The landing zone has a **home Region** and you choose which Regions to govern. It creates a Security OU holding shared accounts: a **Log Archive** account that collects logs from all accounts and an **Audit** account that security and compliance staff use for read access across the organization. Many organizations add further OUs, such as a Sandbox for experiments. A dashboard shows enrolled accounts, enabled controls and non-compliant resources.

Control Tower also watches for **drift**, which is divergence from the setup it created. If someone changes something it manages outside its process, it flags the difference. For that reason you customize a Control Tower landing zone in supported ways rather than editing its resources directly.

### Controls: the AWS guardrails

A **control**, once called a guardrail, is a rule in plain language that governs the environment. Control Tower has three kinds, which map to how the rule is carried out.

| Kind | What it does | Implemented with |
| --- | --- | --- |
| Preventive | Stops an action from happening | Service control policies and resource control policies |
| Detective | Notices non-compliance and reports it | AWS Config rules |
| Proactive | Checks a template before resources are created | CloudFormation hooks |

Controls also carry a guidance level: mandatory ones are always applied and cannot be changed, while strongly recommended and elective ones you may switch on or off. A **service control policy (SCP)** sets the maximum permissions available in an account or OU. It never grants anything. If an SCP does not allow an action, nobody in those accounts can perform it, not even the account's administrators. If it does allow it, the person still needs an IAM permission to act. This is the key difference from Azure, where an RBAC role assignment grants access directly and Azure Policy separately limits what resources look like.

### Creating accounts at scale

**Account Factory** is Control Tower's configurable account template. A team requests an account, and it arrives already enrolled with the baseline settings and controls applied. This parallels subscription vending. When you want the Git-driven version, **Account Factory for Terraform** creates accounts from a pipeline in the same way that a vending pipeline creates subscriptions. People sign in to the accounts through **IAM Identity Center**, which assigns groups to accounts and permission sets, comparable to Microsoft Entra groups with RBAC roles.

### Comparing the two clouds

| Idea | Azure | AWS |
| --- | --- | --- |
| Container for grouping | Management group | Organizational unit (OU) |
| Unit of billing and isolation | Subscription | Account |
| Preventive guardrail | Azure Policy (Deny) | Service control policy |
| Detective guardrail | Azure Policy (Audit) | AWS Config rule |
| Account or subscription vending | Subscription vending | Account Factory, Account Factory for Terraform |
| Packaged landing zone | Azure landing zone accelerators | AWS Control Tower |

Read the table as a translation guide, not a perfect mapping. An OU is closer to a management group than any other construct, but the two are not identical: an Azure management group inherits both policy and role assignments directly, whereas in AWS access is granted through IAM and IAM Identity Center and the OU's policies only restrict. A subscription and an account both isolate and bill, though accounts have a stronger boundary because each has its own IAM, with its own users, roles and policies. Knowing where the mapping bends helps you avoid carrying a wrong assumption from one cloud to the other.

Beyond the names, remember the behavioral differences. SCPs only restrict; Azure Policy can also change resources (Modify) and deploy missing ones (DeployIfNotExists). When a company uses both clouds, align the intent, such as every workload logs centrally, only approved Regions are used and public exposure is blocked, and implement each with the native tool rather than forcing one cloud's pattern onto the other.

### In practice

- List the structure in AWS:

```bash
aws organizations list-roots
aws organizations list-organizational-units-for-parent --parent-id <ROOT_ID>
aws organizations list-accounts
```

- An example SCP that denies actions outside two Regions. It is a simplified teaching example. Real policies exempt global services such as IAM, which are not tied to a Region, or they lock teams out:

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

- To compare designs, ask four questions of each cloud: how are new accounts or subscriptions created, where are logs collected, who can change guardrails, and how are exceptions tracked?

### Common mistakes

- Assuming an SCP gives a user a permission. It only sets the ceiling.
- Running workloads in the management account instead of keeping it for administration.
- Writing an SCP that blocks global services and locking teams out.
- Building a different, unmatched set of rules in each cloud with no shared standard.
- Customizing a Control Tower landing zone outside its supported process, which causes drift.

### Key ideas

- AWS Organizations, OUs and accounts correspond to management groups and subscriptions.
- Control Tower sets up a governed landing zone with a log archive, an audit account and controls.
- Preventive controls use SCPs, detective controls use Config rules and proactive controls use CloudFormation hooks. SCPs only limit permissions, never grant them.
- Account Factory is the vending machine for accounts; align intent across clouds and use each cloud's native tools.

### Key terms

- **AWS Organizations**: AWS's service for grouping and governing accounts.
- **Control Tower**: AWS's packaged landing zone with controls and account provisioning.
- **Service control policy (SCP)**: a rule setting the maximum permissions in an OU or account.
- **Account Factory**: Control Tower's way to create enrolled accounts.
- **AWS Config rule**: a check that reports whether resources meet a standard.
