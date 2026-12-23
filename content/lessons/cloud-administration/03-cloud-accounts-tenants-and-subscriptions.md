# Module 3: Cloud Accounts, Tenants and Subscriptions

Before you can create a single virtual machine you need an account, and the way accounts are organised decides who can do what, who gets the bill and how far a mistake can spread. Azure and AWS use different words for similar ideas. This module explains Azure tenants and subscriptions, how management groups organise them, how AWS accounts and AWS Organizations compare, why companies split their environments across several subscriptions or accounts, and how to secure a new account from day one. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: Tenants, subscriptions and accounts

Before you can create a single virtual machine you need an account, and the way accounts are organised decides who can sign in, who receives the bill and how far a mistake can spread. Azure and AWS organise this differently, and mixing up their words is the most common beginner confusion. By the end of this lesson you should be able to explain what a tenant, a subscription and an AWS account are, how they relate to each other, and how to check which ones you are using.

### Two questions every cloud must answer

Imagine Contoso, a company with 200 staff. When one of them opens the cloud portal, the provider has to answer two separate questions. First, who is this person, and are they really who they claim to be? Second, which resources may they use, and whose bill do those resources go on? A well-organised cloud keeps the answers apart, because the first changes whenever someone joins or leaves, and the second changes whenever a project starts or ends.

Azure answers the questions with two different objects. The directory of people answers the first question, and the container for resources answers the second. AWS combines both in a single object. Keeping this contrast in mind will make the rest of the lesson straightforward.

### The Azure tenant: who you are

An Azure **tenant** is a dedicated instance of **Microsoft Entra ID**, Microsoft's cloud identity service, which used to be called Azure Active Directory. The tenant holds the organisation's users, groups and registered applications, and it is where passwords, multi-factor authentication and sign-in rules are managed. Contoso gets a tenant the first time it signs up for a Microsoft cloud service such as Microsoft 365 or Azure. Its name looks like `contoso.onmicrosoft.com`, and every tenant has a unique identifier, a long string of letters and digits called a GUID.

The tenant holds identities and does not hold servers. You cannot create a virtual machine "in a tenant". It is the place that decides who someone is, and the subscriptions beneath it decide what they can build.

### The Azure subscription: what you build and pay for

An Azure **subscription** is the container in which resources live, and it is also the unit that is billed. Every Azure resource, whether it is a VM, a disk or a database, belongs to exactly one subscription, and the monthly invoice is calculated per subscription. A subscription can also carry its own permissions and its own limits, so it works as a boundary for access, cost and quotas at once.

The link between the two objects is simple. Each subscription trusts exactly one tenant to sign people in, but one tenant can be trusted by many subscriptions. Contoso might have one tenant and, beneath it, separate subscriptions for production, testing and a research team. Because they share the tenant, staff use one set of accounts across all of them. Follow this in the diagram: the tenant sits above, the subscriptions hang below it, and resources sit inside the subscriptions.

{{visual:tenant-subscriptions}}

### The AWS account: both at once

In AWS the basic container is the **account**, and it plays both roles. It holds the resources, receives the bill and is the main security boundary. People and applications that use it are managed with **IAM** (Identity and Access Management) inside the account, or through a central sign-in service that points at several accounts. The first user of an AWS account is its **root user**, which has complete control, a topic that lesson 5 returns to.

So the closest match is this: an Azure subscription resembles an AWS account because both hold resources and receive a bill. An Entra tenant has no single AWS counterpart, because AWS has no separate directory object that sits above accounts in the same way. When you read a design that mentions "the account", ask yourself whether it means the identity directory, the billing container or both, since the answer depends on the provider.

### Seeing your own tenants and subscriptions

A person can belong to more than one tenant. A consultant might have an account in their own company's tenant and be invited as a guest into several customers' tenants. That is why administrators check where they are before they act. The Azure CLI shows every subscription your sign-in can see, together with the tenant that each one trusts, and the AWS CLI shows the identity that is currently in use. Both commands appear in the next section.

Be careful with an assumption that surprises many people: using the same sign-in page does not mean sharing a tenant. A work account and a personal Microsoft account both sign in at the same address, yet they belong to different directories, and each shows a different list of subscriptions.

### In practice

- Contoso already uses Microsoft 365, so it already has a tenant. Its first Azure subscription attaches to that same tenant, and staff sign in with the accounts they already have. No second directory is needed.
- List the subscriptions your signed-in account can see, with the tenant of each:

```bash
az account list --query "[].{name:name, id:id, tenantId:tenantId}" --output table
```

The result has one row per subscription. If two rows show different `tenantId` values, you can reach more than one directory, so take care which one you act in.

- Show which AWS account and identity the CLI is using before you change anything:

```bash
aws sts get-caller-identity
```

It prints the account number, the user or role and its identifier. A wrong account number is a sign to stop before you create or delete anything.

### Common mistakes

- Treating the tenant and the subscription as the same thing. The tenant is the directory of identities, while the subscription is where resources and bills live.
- Creating a new tenant for every project, which splits identities across several directories and creates extra administration.
- Assuming a personal and a work account share a tenant because they use the same sign-in page.
- Looking for an Entra tenant in AWS, or an AWS-style account in Azure, instead of learning how each provider divides the job.

### Key ideas

- A tenant is a Microsoft Entra ID directory of users, groups and applications.
- A subscription holds resources and is billed; it trusts one tenant, and a tenant can have many subscriptions.
- An AWS account is the container, the billing unit and the security boundary at once.
- An Azure subscription is the closest match to an AWS account.
- Always confirm which tenant, subscription or account you are working in.

### Key terms

- **Tenant**: a dedicated Microsoft Entra ID directory for an organisation.
- **Subscription**: an Azure container for resources and a billing unit.
- **AWS account**: the AWS container for resources, access and billing.
- **Microsoft Entra ID**: Microsoft's cloud identity service, formerly Azure Active Directory.
- **IAM**: the AWS service that manages users, roles and permissions.
- **Root user**: the original identity of an AWS account, with unrestricted access.

## Lesson 2: Azure management groups and subscriptions

A company with two subscriptions can manage each one by hand. A company with fifty cannot: someone would have to repeat every rule fifty times and would eventually forget one. Azure solves this with management groups, a layer above subscriptions where a rule is set once and applies to everything beneath. By the end of this lesson you should be able to draw the Azure hierarchy, explain how settings flow down it, and create a management group and move a subscription into it.

### The problem management groups solve

Suppose Contoso has grown to twelve subscriptions: several for production systems, several for development and testing, one for shared networking and one for security logging. The security team wants a rule that nothing may be created outside two approved regions, and the finance team wants a particular group of auditors to read every production subscription. Doing this subscription by subscription takes time, and a new subscription added next month would have none of it until someone remembered.

What is needed is a place to say "all production subscriptions" once. A **management group** is exactly that: a container that holds subscriptions, or other management groups, and lets you attach rules to the group instead of to each member.

### The hierarchy and inheritance

Azure arranges its scopes in four levels. At the top are management groups, below them subscriptions, below those resource groups, and at the bottom the individual resources. A **scope** is simply a level at which you can attach a rule or a permission. The key property is **inheritance**: whatever you apply at a level flows down to everything beneath it.

So if Contoso assigns an Azure Policy at the management group `mg-prod`, every subscription inside it, every resource group in those subscriptions and every resource in those groups is subject to it. **Azure Policy** is the service that defines rules about what may be created and how, for example "only these regions" or "every resource must carry a cost-centre tag". The same flow applies to **role assignments**, the grants that give a person a role such as Reader on a scope. A Reader role given at `mg-prod` lets the auditors read every production subscription at once.

Inheritance only goes downwards. A rule set on one resource group never affects its neighbour or the subscription above it.

### Structure and limits

Every tenant has a single **root management group**, created automatically, and all other management groups and subscriptions sit below it. Management groups can be nested to build a tree. Microsoft documents a limit of six levels of depth, not counting the root level or the subscription level. A subscription can belong to only one management group at a time, which keeps inheritance unambiguous: there is exactly one chain of parents above it.

Two common layouts are by environment, with groups such as production and non-production, and by business unit, with a group for each department. Many organisations combine them. The best advice is to keep the tree as shallow as the organisation allows. Each extra level is another place where a surprising rule can hide, and a tenant with four levels of groups is hard for a new administrator to reason about.

### Who may change the structure

The root management group is powerful, because anything assigned there reaches every subscription in the tenant. For that reason, managing the hierarchy needs specific permissions, and in a new tenant even a Global Administrator does not see the whole tree until they **elevate access** to manage all subscriptions and management groups. That step is deliberate: it makes the administrator confirm they are taking a broad power. Few people should hold it, and nobody should use it for daily work.

For the same reason, avoid putting broad roles such as Owner at the root. A role granted there is inherited by every subscription, including ones that do not exist yet.

### Where new subscriptions land

When someone creates a new subscription, it must go somewhere in the tree. By default it is placed under the root management group, and so it receives only what is assigned at the root. An administrator can change the default management group in the hierarchy settings, so that new subscriptions land in a sandbox group with tight limits and are moved to a production group only after review. Without that setting, a new subscription starts with the widest freedom in the tenant, and nobody has yet checked it. Many teams therefore treat "which group does a new subscription join?" as a deliberate decision, and not as something that just happens.

### In practice

- Contoso creates `mg-prod`, moves its production subscriptions into it and assigns a policy that allows only two approved regions. Every production subscription gets the rule at once, and a subscription added to the group later receives it automatically.
- Create a management group and move a subscription into it. The `--name` is the short identifier and cannot be changed later, while `--display-name` is the friendly label:

```bash
az account management-group create --name mg-prod --display-name "Production"
az account management-group subscription add --name mg-prod --subscription "<subscription-id>"
```

Replace `<subscription-id>` with the GUID shown by `az account list`.

- Check the result by listing the groups, and add `--expand --recurse` to `az account management-group show --name mg-prod` if you want to see the children:

```bash
az account management-group list --output table
```

- Before assigning anything, ask which scope is right. If a rule should apply only to one project, assign it on that subscription or resource group instead of a high management group.

### Common mistakes

- Building a deep hierarchy for a small company. Keep it as flat as the organisation allows.
- Assigning broad roles at the root management group, which gives access to everything.
- Forgetting that a policy set high in the hierarchy applies to every subscription below it, including ones that appear later.
- Expecting a subscription to sit in two management groups. It has one parent.

### Key ideas

- A management group is a container above subscriptions that lets you set rules once for many subscriptions.
- The hierarchy runs management groups, subscriptions, resource groups, resources, and settings are inherited downwards.
- Each tenant has one root management group, and a subscription belongs to one group at a time.
- Azure documents a limit of six levels below the root, but a shallow tree is easier to understand.
- Assignments at the root reach everything, so use them sparingly.

### Key terms

- **Management group**: a container for organising subscriptions and applying policy and roles.
- **Root management group**: the top group in a tenant.
- **Scope**: a level in the hierarchy at which a rule or permission can be attached.
- **Inheritance**: settings applied at a higher level that flow to everything below.
- **Azure Policy**: a service that enforces rules on resources.
- **Role assignment**: a grant of a role to a person or application at a scope.

## Lesson 3: AWS Organizations and member accounts

An AWS account is a strong boundary, so companies use many of them. That raises the same problem as in Azure: who creates the accounts, who pays for them and how are common rules applied? AWS answers with a service called AWS Organizations. By the end of this lesson you should be able to describe the parts of an organization, explain what a service control policy does and does not do, and run the commands that list and create accounts.

### From one account to an organization

A new company usually starts with one AWS account. As it grows it adds separate accounts for production, development and security logging, for reasons the next lesson explains. Each account has its own bill, its own sign-in arrangements and its own settings. Left alone, they drift apart: someone pays three invoices by card, and nobody can say whether the rules are the same everywhere.

AWS Organizations joins the accounts. An **organization** is a set of AWS accounts managed together. One of them is the **management account**, which created the organization, and the rest are **member accounts**. The management account can invite existing accounts, create new ones and organise them. It also pays the charges of every member, which is called **consolidated billing**: the invoice is one, and the usage of all accounts is added up, which can also qualify the group for volume discounts.

### Organizing accounts into units

Member accounts are arranged in **organizational units (OUs)**, which are folders that can be nested. Contoso might have an OU named `Workloads` containing sub-OUs `Prod` and `Dev`, and another named `Security` with the logging and audit accounts. Rules attach to an OU, and every account inside, including those in nested OUs, receives them. This is the same idea as an Azure management group, with a different name: the OU is the container, and the rule flows downward. An account can be moved from one OU to another later, for example when a test account becomes a production one. It then stops receiving the rules of its old OU and starts receiving those of the new one, so review what will change before you move it.

To see how the pieces fit together, follow one request. A developer in the `dev` account asks AWS to launch a large instance. AWS first checks the SCPs on the account, on its OU and on every OU above it up to the organization root, and each of them must allow the action. If any level denies it, the request ends there. Only if all of them allow it does AWS go on to check the developer's own IAM permissions, and the request succeeds only when those allow it too. In effect, the permissions the developer really has are the overlap between what the SCPs permit and what IAM grants. This overlap is why the structure of the OUs matters: an SCP placed on a high OU reaches every account beneath it.

### Service control policies

The main way to apply a rule across many accounts is a **service control policy (SCP)**. An SCP sets the maximum permissions that are available in the accounts it covers. It is easy to misunderstand, so be precise: an SCP never grants anything by itself. It acts like a fence around an account. Inside the fence, the account's own IAM policies decide who may do what, but if an SCP denies an action, no IAM policy in that account can allow it, even for the account's administrator.

Take an example. Contoso wants no development account to launch very large, expensive instance types. It attaches an SCP to the `Dev` OU that denies the creation of such instances. A developer in a dev account who has full IAM administrator rights still gets "access denied" when they try. The developer's rights are the inside of the fence, and the SCP is the fence.

There is an important exception: SCPs do not affect the management account. Because that account is exempt from the fence, you should keep workloads out of it and use it only to administer the organization.

### Helpers for building a multi-account setup

Two services build on Organizations. **AWS Control Tower** sets up a recommended multi-account environment for you, with a baseline of accounts and a set of **controls**, which are predefined governance rules that are either preventive, built on SCPs, or detective, built on checks that report a problem. Earlier AWS material calls them guardrails. **IAM Identity Center** gives staff one place to sign in and then choose among the accounts and roles they have been given, so nobody needs a separate password for every account. You do not need either one to understand Organizations, but you will meet both in real environments.

### In practice

- Contoso creates accounts named `prod`, `dev` and `security-logging` under its organization, and applies an SCP to the `Dev` OU that blocks expensive instance types.
- List the accounts in an organization. Run it from the management account:

```bash
aws organizations list-accounts --output table
```

The table shows each account's ID, name, email address and status, so you can spot an account that was suspended or one nobody recognises.

- Create a new member account. Every account needs its own unique email address, which becomes its root user:

```bash
aws organizations create-account --email aws-dev@example.com --account-name dev
```

The command returns a request ID at once and the account is created in the background, so check progress with `aws organizations describe-create-account-status --create-account-request-id <id>`.

### Common mistakes

- Running workloads in the management account. It is the most powerful account and is not restricted by SCPs.
- Treating an SCP as a grant. It can only remove permissions, never add them.
- Reusing one email address for several accounts. Each account needs its own address.
- Attaching an SCP to the organization root without testing it on one OU first, and blocking something every team depends on.

### Key ideas

- An organization is a set of AWS accounts under one management account, with member accounts beneath it.
- The management account pays for everyone through consolidated billing.
- Accounts are grouped into OUs, and rules attached to an OU reach every account inside.
- An SCP sets the maximum permissions in an account and never grants access itself.
- SCPs do not apply to the management account, so keep workloads elsewhere.

### Key terms

- **AWS Organizations**: the AWS service for managing many accounts together.
- **Management account**: the account that owns the organization and pays the bill.
- **Member account**: any other account in the organization.
- **Organizational unit (OU)**: a group of accounts in the hierarchy.
- **Service control policy (SCP)**: a policy that sets the maximum permissions in member accounts.
- **Consolidated billing**: one bill for all accounts, paid by the management account.
- **IAM Identity Center**: the AWS service for one sign-in to many accounts.

## Lesson 4: Why companies use several subscriptions or accounts

A newcomer often asks why a company would not simply put everything in one subscription or account. It would be simpler to manage, after all. The answer is that a subscription or account is a boundary, and boundaries limit damage, separate responsibilities and keep costs visible. Both Microsoft and AWS recommend using several. By the end of this lesson you should be able to name the main reasons for splitting, describe a typical layout, and switch safely between subscriptions with the command line.

### A mistake in one place should not break another

Imagine Contoso keeps its public website, its test servers and its security logs in one subscription. A junior developer, tidying up after a test, runs a command that deletes every resource group whose name begins with `app-`. The test group goes, and so does `app-website`, because the names were similar. The website is down.

If the website had lived in its own production subscription and the developer had worked in a development subscription with no rights in production, the command could not have reached it. The idea is called **blast radius**: how far the damage of one mistake, or of one stolen credential, can spread. Every boundary you add shrinks the radius, since an attacker who steals a developer's password gets only what that developer could reach in the boundary.

### The main reasons to split

Blast radius is one reason, and several more point the same way.

**Access control.** Permissions are granted at a subscription or account, so splitting lets you give developers broad rights in development and read-only rights in production without writing complicated rules. This also supports **separation of duties**, the principle that no single person or account should be able to do everything, such as both creating a payment and approving it.

**Cost tracking.** Each subscription or account receives its own bill, so the finance team sees exactly what production costs compared with testing, and each team sees what it spends.

**Service limits.** Both providers apply quotas per subscription or account, a topic lesson 6 covers. A big test run in a shared subscription can use up the capacity that production needs. Separate containers have separate allowances.

**Compliance.** A regulated workload, such as one that handles payment card data, can live in a locked-down subscription with stricter policy, so the strict rules do not have to apply to everything else, and auditors have a smaller area to examine.

Cost is a good example of a reason that is easy to overrate. Tags, the labels you attach to resources, can also split a bill by team or project inside one subscription, and are cheaper to manage than extra subscriptions. Use a separate subscription when you need a hard boundary for access, quotas or compliance, and use tags when you only need to see who spent what.

### A typical layout

Real companies converge on a similar pattern. They keep separate subscriptions or accounts for production, for non-production such as development and testing, for shared networking that connects everything, and for security and logging, where logs are collected so that an attacker who takes over a workload cannot delete the evidence. Microsoft and AWS both describe a prepared, governed set of such containers as a **landing zone**: the foundation you set up before workloads arrive, so that each new application lands in a place that already has the right rules.

Splitting has a price. More containers means more to manage, and without a plan it turns into dozens of subscriptions with confusing names. That is why you pair the split with the structures in the previous lessons, management groups in Azure and Organizations in AWS, and agree naming rules, such as `sub-prod`, `sub-dev` and `sub-security`, from the start. Do not split further than the reasons above justify: a three-person company rarely needs more than a few.

### Working across several subscriptions

Once you have several, the main skill is knowing which one you are in. The Azure CLI has a notion of a current default subscription, and commands run against it unless you say otherwise. If you forget which is current, a command meant for development can run against production.

Make `az account show` a habit before anything destructive. It prints the active subscription, and you can read its name and ID before pressing Enter. Many teams also give the terminal prompt or the portal a visible colour or label per environment. Deleting resources in the wrong subscription is a common, avoidable error.

### In practice

- Contoso's shop runs its website in `sub-prod`, tests in `sub-dev` and keeps logs in `sub-security`. A developer mistake in `sub-dev` cannot delete the live website, and a stolen developer password cannot read the logs.
- Switch the Azure CLI to another subscription and confirm the change:

```bash
az account set --subscription "sub-dev"
az account show --query "{name:name, id:id}" --output table
```

The first command changes the default; the second prints its name and ID. The `--subscription` argument accepts a name or an ID, and IDs are safer because names can be duplicated.

- You can also name the subscription in a single command without changing the default, which removes the risk of a forgotten switch:

```bash
az group list --subscription "sub-prod" --output table
```

### Common mistakes

- Putting production and test in one subscription, then giving developers production access.
- Creating dozens of subscriptions with no naming rules or management group plan.
- Running commands without checking which subscription or account is active.
- Splitting so finely that no one understands the layout, when a few well-chosen boundaries would have done.

### Key ideas

- A subscription or account is a boundary that limits the blast radius of mistakes and compromised credentials.
- Splitting allows different access for each environment, separate bills, separate quotas and stricter compliance where needed.
- A common layout separates production, non-production, shared networking and security logging.
- Pair many containers with management groups or Organizations and a naming plan.
- Check which subscription or account is active before any destructive command.

### Key terms

- **Blast radius**: how far the damage of one mistake or breach can spread.
- **Landing zone**: a prepared, governed set of accounts or subscriptions for running workloads.
- **Quota**: a limit on how many of a resource you can create.
- **Separation of duties**: splitting access so no one account can do everything.

## Lesson 5: Creating and securing the first account

The first account of a cloud environment holds the most power, and attackers know it. Whoever controls it can read every file, create servers that run up a huge bill and delete the backups. Securing it takes an hour and prevents the worst outcomes, so do it before you build anything. By the end of this lesson you should be able to secure a new AWS account and a new Azure tenant, explain what emergency access accounts are for, and check who currently holds powerful roles.

### What makes the first identity dangerous

When you create an AWS account you sign in with the email address and password you registered. This identity is the **root user**, and it can do everything in the account. Unlike ordinary IAM users, IAM permission policies cannot restrict it. (In an organization, an SCP can restrict the root user of a member account.) A stolen root password therefore gives an attacker the entire account, and a few tasks, such as closing the account, can only be done by the root user. That combination is why AWS advice is to use the root user as little as possible.

Azure has the same problem in a different shape. The person who creates a new tenant becomes a **Global Administrator** in Microsoft Entra ID, the highest-privilege role in the directory. It can manage every user, every setting and, once elevated, every subscription. The number of people holding it should be small, for the simple reason that each of them is a target.

### Protecting the root user in AWS

The checklist for the AWS root user is short. Turn on **multi-factor authentication (MFA)**, which means signing in with something more than a password, usually a code from an authenticator app or a hardware security key. Do not create access keys for the root user, because a key is a password that never asks for a second factor and is easily leaked. Then create a user for daily work: either a user in IAM Identity Center or an IAM user with an administrator role, give that user MFA as well, and sign out of the root user. Keep the root password and MFA device somewhere the company controls, not in one person's pocket.

Register the account with a shared mailbox, such as `aws-owner@contoso.example`, rather than one person's address. Account recovery and billing notices go to that address, and if the person leaves, the company would otherwise lose control. Finally, set up billing alerts early so that an unexpected spike reaches a person within hours.

### Protecting the Azure tenant

In Azure, require MFA for every administrator and assign people the narrowest role that fits their job, instead of making everyone a Global Administrator. Microsoft recommends having fewer than five Global Administrators. Day-to-day staff should use ordinary accounts, and use administrative roles only when needed.

**Security defaults** are a ready-made baseline in Microsoft Entra ID that you can switch on with one setting. They require all users to register for MFA, ask administrators for it, and block older sign-in methods that cannot do MFA. They are meant for tenants that are not using Conditional Access, the more flexible rule engine that a later module teaches. For a brand-new tenant they are a good first step.

### Emergency access accounts

There is a risk in strong protection: you can lock yourself out. A mistake in a sign-in rule, a failure of the MFA service or a departed administrator could leave nobody able to get in. Microsoft therefore recommends at least two **emergency access accounts**, also called break-glass accounts, after the box in a fire station that you break only in an emergency.

These accounts are cloud-only, meaning they are not synced from an on-premises directory, and they are excluded from the normal sign-in rules that could be the cause of the lockout. They carry the Global Administrator role and very long, random passwords, usually stored in two separate secure places. Because they bypass the usual controls, they must be protected strongly with a phishing-resistant method such as a hardware key and watched closely: any sign-in to one should raise an alert, since it should almost never happen. Then test them every few months. A break-glass account that no longer works is worse than none, because everyone believes they are covered.

A last habit completes the picture: review the list of administrators on a schedule, such as every quarter. People change jobs, contractors leave and projects end, and a role that was right a year ago may belong to someone who no longer needs it. The list of role assignments is the evidence, and removing unneeded access costs nothing.

### In practice

- A small company signs up for Azure. The first administrator enables MFA for themself, creates two emergency access accounts, turns on security defaults and gives day-to-day administrators the narrowest role that fits.
- Check who holds roles on a subscription and look for anything unexpected, such as a former contractor:

```bash
az role assignment list --scope "/subscriptions/<subscription-id>" --output table
```

Each row shows a person or application, the role and the scope. Remove anything nobody can explain.

- Give an AWS account a readable sign-in name, so staff can recognise it and bookmark a sign-in address with that name in it:

```bash
aws iam create-account-alias --account-alias example-company-prod
```

The alias must be globally unique, and the sign-in address becomes `https://example-company-prod.signin.aws.amazon.com/console`.

### Common mistakes

- Using the root user or a Global Administrator account for daily work.
- Registering the account to one person's personal email, so the company loses control when that person leaves.
- Creating emergency access accounts and never checking that they still work.
- Creating access keys for the root user because a tutorial did.

### Key ideas

- The first identity in each cloud, the AWS root user and the Entra Global Administrator, has the most power and needs the most protection.
- Turn on MFA for the root user, create no root access keys and use a separate admin for daily work.
- Keep the number of Global Administrators small and require MFA for all of them.
- Emergency access accounts prevent lockout; keep at least two, monitor them and test them.
- Use a shared mailbox as the account owner and set billing alerts early.

### Key terms

- **Root user**: the original AWS account identity with unrestricted access.
- **Global Administrator**: the highest-privilege role in Microsoft Entra ID.
- **Multi-factor authentication (MFA)**: signing in with more than a password.
- **Emergency access account**: a protected account kept for when normal sign-in fails.
- **Security defaults**: a Microsoft baseline of identity protections.

## Lesson 6: Subscription limits and quotas

Every Azure subscription and AWS account has limits on how much of each service it can use. You will hit one on the day a project needs ten more virtual machines, and the failure message will look like a mystery unless you know quotas exist. By the end of this lesson you should be able to explain why quotas exist, tell adjustable limits from hard ones, check your usage against a limit in each provider, and request an increase before it blocks a deployment.

### What a quota is and why it exists

A **quota**, also called a service limit, is a cap on how many of a resource a subscription or account may create. Typical examples are virtual CPU cores, public IP addresses and storage accounts. They exist for two reasons. They protect you, because a script that goes wrong or an attacker who steals a credential cannot create ten thousand servers before anyone notices. They also protect the provider, whose data centres have finite capacity and cannot give every new customer unlimited machines at once.

A new subscription or account starts with default quota values, and the provider may adjust them over time based on how you use the service. That explains a common surprise: a company that just opened a fresh subscription tries to deploy a large cluster and fails, although the same template worked in an older subscription.

### Limits belong to a region

Most limits apply **per region**. Having room in West Europe tells you nothing about East US. A team that checks the quota in one region and then deploys in another will be caught out. The same is true for the VM size: Azure counts virtual CPUs (vCPUs) in the Compute quotas of each region, with a **total regional** limit and a separate limit for each **VM family**, which is a group of sizes built on similar hardware, such as the D-series. A deployment must fit inside both, so check both numbers. Forty small VMs may fit the family limit and still break the regional total.

AWS groups EC2 vCPU limits by instance family type in a similar way, for example one limit for running On-Demand Standard instances and another for GPU instances, and they also differ per region.

### Adjustable limits and hard limits

Quotas come in two kinds. An **adjustable limit** is a default you can ask the provider to raise: you submit a request, and for small increases approval is often automatic and takes minutes. A **hard limit** is fixed and no request will change it. When you reach one, the answer is to change the design, for example by spreading resources across another subscription or account, which links back to lesson 4. Always check whether a limit is adjustable before you promise a customer a date.

One more point deserves emphasis. A quota is not spending. A high quota costs nothing until you create resources. But it does widen what a mistake or an attacker can create, so ask for what the plan needs with some headroom, not an enormous figure "just in case".

Work through a small example. Contoso wants to deploy 40 VMs of a size that uses 4 vCPUs each. That is 160 vCPUs, so the regional total must have at least 160 free. If the deployment's family limit is 100 and 20 are already in use, only 80 are free there and the deployment fails even though the regional total looks fine. The fix is to request a higher limit for that family, or to use a second family for part of the fleet. The subtraction of used from limit, done for both numbers, tells you what to request before the day of the launch, and the arithmetic takes a minute.

### Checking and raising quotas

In Azure, the **Quotas** page of the portal shows usage against limit for each provider, region and VM family, and lets you submit an increase request for compute quotas. Large increases or unusual sizes can open a support case instead of being approved at once. On the command line, the usage listing shows the same numbers.

In AWS, **Service Quotas** is the one place to view limits and request increases for most services. You choose the service and the specific quota, and AWS tells you whether it is adjustable and what the current value and default are.

Plan for the time it takes. An increase is not always instant, especially for GPU or very large VM sizes, so check quotas while planning a launch and not while performing it.

### In practice

- A team plans to deploy 40 virtual machines at once and the deployment fails with a quota error. The administrator compares current usage with the limit, then files an increase before trying again.
- Show Azure vCPU usage against the limit for a region:

```bash
az vm list-usage --location eastus --output table
```

Each row names a quota, with `CurrentValue` and `Limit` columns. The row for "Total Regional vCPUs" is the overall cap, and the rows for individual VM families, such as `Standard DSv5 Family vCPUs`, are the per-family ones.

- In the Azure portal, search for **Quotas**, choose **Compute**, pick the subscription and region, and request a new limit for the VM family. Small increases are often approved automatically, while large ones may open a support case.
- In AWS, list the EC2 quotas for the current region and then request an increase. The first command filters for the vCPU quota for standard On-Demand instances and prints its name, code and value, and the second asks for a new value using that code:

```bash
aws service-quotas list-service-quotas --service-code ec2 \
  --query "Quotas[?contains(QuotaName,'Running On-Demand Standard')].[QuotaName,QuotaCode,Value]" \
  --output table

aws service-quotas request-service-quota-increase \
  --service-code ec2 --quota-code <quota-code> --desired-value 256
```

Use the quota code from the first command in place of `<quota-code>`. AWS then tracks the request, and `aws service-quotas list-requested-service-quota-change-history` shows its status.

### Common mistakes

- Finding out about a quota when a production deployment fails at the worst moment.
- Checking the limit in one region and deploying in another.
- Requesting an enormous increase "just in case". Ask for what the plan needs, with headroom.
- Treating a hard limit as something support can change, instead of redesigning across more subscriptions or accounts.

### Key ideas

- A quota caps how many of a resource a subscription or account may create, protecting both you and the provider.
- Most quotas apply per region, and Azure vCPU quotas have a regional total plus one for each VM family.
- Adjustable limits can be raised by request, and hard limits cannot, so those need a different design.
- A quota costs nothing by itself, but a very high one widens the harm of a mistake.
- Check quotas while planning, since increases are not always instant.

### Key terms

- **Quota**: the maximum number of a resource a subscription or account may use.
- **Adjustable limit**: a quota you can ask the provider to raise.
- **Hard limit**: a fixed maximum that cannot be raised.
- **VM family**: a group of VM sizes built on similar hardware.
- **Service Quotas**: the AWS service for viewing and requesting quota increases.
- **vCPU quota**: the cap on virtual CPU cores you can run in a region.
