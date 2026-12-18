# Module 3: Cloud Accounts, Tenants and Subscriptions

Before you can create a single virtual machine you need an account, and the way accounts are organised decides who can do what, who gets the bill and how far a mistake can spread. Azure and AWS use different words for similar ideas. This module explains Azure tenants and subscriptions, how management groups organise them, how AWS accounts and AWS Organizations compare, why companies split their environments across several subscriptions or accounts, and how to secure a new account from day one. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: Tenants, subscriptions and accounts

Azure separates "who you are" from "what you pay for and build in". People and apps live in a **tenant**, and resources live in **subscriptions**. AWS combines these ideas into a single **account**.

{{visual:tenant-subscriptions}}

### Key ideas
- An Azure **tenant** is a dedicated instance of Microsoft Entra ID. It holds the users, groups and applications of an organisation. It is created when an organisation first signs up for a Microsoft cloud service, such as Microsoft 365 or Azure.
- An Azure **subscription** is a container for resources and the unit that is billed. Every Azure resource lives in exactly one subscription.
- Each subscription trusts one tenant to sign people in. A tenant can have many subscriptions.
- An AWS **account** is both the container for resources and the billing and security boundary. AWS users and roles are managed with IAM, inside the account or through a central sign-in service.
- Rough mapping: an Azure subscription is closest to an AWS account, and an Entra tenant has no single AWS twin.
- The person who first creates an account holds powerful access, so the first account needs care (the last lesson covers this).

### In practice
- A company already uses Microsoft 365, so it already has a tenant. Its Azure subscription attaches to that same tenant, and staff sign in with the accounts they already have.
- List the subscriptions your signed-in account can see, along with the tenant of each:

```bash
az account list --query "[].{name:name, id:id, tenantId:tenantId}" --output table
```

- Show the identity and account the AWS CLI is currently using:

```bash
aws sts get-caller-identity
```

### Common mistakes
- Treating the tenant and the subscription as the same thing. The tenant is the directory of identities. The subscription is where resources and bills live.
- Creating a new tenant for every project, which splits identities and creates extra admin work.
- Assuming a personal and a work account share a tenant because they use the same sign-in page.

### Key terms
- **Tenant**: a dedicated Microsoft Entra ID directory for an organisation.
- **Subscription**: an Azure container for resources and a billing unit.
- **AWS account**: the AWS container for resources, access and billing.
- **Microsoft Entra ID**: Microsoft's cloud identity service, formerly Azure Active Directory.

## Lesson 2: Azure management groups and subscriptions

Once a company has more than a handful of subscriptions, it needs a way to apply the same rules to many of them. Azure does this with management groups.

### Key ideas
- A **management group** is a container above subscriptions. You can apply Azure Policy and role assignments to a management group, and they flow down to every subscription beneath it.
- Every tenant has a single **root management group**. All other management groups and subscriptions sit below it.
- Management groups can be nested in a hierarchy. Microsoft documents a limit of six levels, not counting the root level and the subscription level.
- The hierarchy is: management groups, then subscriptions, then resource groups, then resources. Settings are inherited downwards.
- A subscription can belong to only one management group at a time.
- Typical layouts group by environment (production and non-production) or by business unit.
- Changing the root management group needs elevated access, so few people should have it.

### In practice
- A company creates a management group named `mg-prod` and puts its production subscriptions in it, then assigns a policy that only allows approved regions. Every production subscription gets the rule at once.
- Create a management group and move a subscription into it:

```bash
az account management-group create --name mg-prod --display-name "Production"
az account management-group subscription add --name mg-prod --subscription "<subscription-id>"
```

- Show the hierarchy to check the result:

```bash
az account management-group list --output table
```

### Common mistakes
- Building a deep hierarchy for a small company. Keep it as flat as the organisation allows.
- Assigning broad roles at the root management group, which gives access to everything.
- Forgetting that a policy set high in the hierarchy applies to every subscription below it.

### Key terms
- **Management group**: a container for organising subscriptions and applying policy.
- **Root management group**: the top group in a tenant.
- **Inheritance**: settings applied at a higher level that flow to everything below.
- **Azure Policy**: a service that enforces rules on resources.

## Lesson 3: AWS Organizations and member accounts

AWS handles multiple accounts with a service called AWS Organizations. It groups accounts and applies controls across them, much as management groups do in Azure.

### Key ideas
- An **organization** is a set of AWS accounts managed together. One account is the **management account**, and the others are **member accounts**.
- The management account creates and invites accounts, and pays the bills for all of them (consolidated billing).
- Accounts are placed in **organizational units (OUs)**, which can be nested.
- **Service control policies (SCPs)** set the maximum permissions available in the accounts they cover. An SCP does not grant access by itself. It limits what the account's own policies can allow.
- SCPs do not apply to the management account, so keep workloads out of it.
- **AWS Control Tower** automates setting up a multi-account environment with guardrails. **IAM Identity Center** gives staff one place to sign in to many accounts.

### In practice
- A company creates separate accounts named `prod`, `dev` and `security-logging` under an organization, and applies an SCP to the `dev` OU that blocks expensive instance types.
- List the accounts in an organization (run from the management account):

```bash
aws organizations list-accounts --output table
```

- Create a new member account. Each account needs a unique email address:

```bash
aws organizations create-account --email aws-dev@example.com --account-name dev
```

### Common mistakes
- Running workloads in the management account. It is the most powerful account and should hold only administration.
- Treating an SCP as a grant. It can only remove permissions, never add them.
- Reusing one email address for several accounts. Each account needs its own.

### Key terms
- **AWS Organizations**: the AWS service for managing many accounts together.
- **Management account**: the account that owns the organization and pays the bill.
- **Organizational unit (OU)**: a group of accounts in the hierarchy.
- **Service control policy (SCP)**: a guardrail that limits permissions in member accounts.

## Lesson 4: Why companies use several subscriptions or accounts

A new learner may ask why a company would not put everything in one subscription or account. Separate containers act as boundaries for access, cost and failure, and both providers recommend using several.

### Key ideas
- **Blast radius**: a mistake or a compromised credential is limited to one subscription or account, not the whole company.
- **Access control**: developers can have broad rights in a development subscription and read-only rights in production.
- **Cost tracking**: each subscription or account gets its own bill, so teams see what they spend.
- **Service limits**: Azure and AWS apply quotas per subscription or account. Separate containers avoid hitting one shared limit.
- **Compliance**: regulated workloads can live in a locked-down subscription with stricter policy.
- A common pattern uses separate subscriptions or accounts for production, non-production, shared networking, and security and logging.
- More containers means more to manage, so use management groups or AWS Organizations from the start.

### In practice
- A shop runs its website in `sub-prod`, tests in `sub-dev`, and keeps logs in `sub-security`. A developer mistake in `sub-dev` cannot delete the live website.
- Switch the Azure CLI between subscriptions, then confirm which one is active:

```bash
az account set --subscription "sub-dev"
az account show --query "{name:name, id:id}" --output table
```

- Always run `az account show` before a destructive command. Deleting resources in the wrong subscription is a common, avoidable error.

### Common mistakes
- Putting production and test in one subscription, then giving developers production access.
- Creating dozens of subscriptions with no naming rules or management group plan.
- Running commands without checking which subscription or account is active.

### Key terms
- **Blast radius**: how far the damage of one mistake or breach can spread.
- **Landing zone**: a prepared, governed set of accounts or subscriptions for running workloads.
- **Quota**: a limit on how many of a resource you can create.
- **Separation of duties**: splitting access so no one account can do everything.

## Lesson 5: Creating and securing the first account

The first account of a cloud environment holds the most power, and attackers look for it. Secure it before you build anything.

### Key ideas
- In AWS, the first sign-in uses the **root user**, who can do everything and cannot be restricted by normal policies. Turn on multi-factor authentication (MFA) for it, do not create access keys for it, and use it only for the few tasks that require it.
- Create an IAM Identity Center user or an IAM user with an administrator role for daily work, and sign out of the root user.
- In Azure, the person who creates the tenant becomes a **Global Administrator** in Microsoft Entra ID. Limit how many people hold that role, and require MFA for every administrator.
- Microsoft recommends at least two **emergency access (break-glass) accounts**, cloud-only and excluded from normal sign-in rules, so a mistake in a policy cannot lock everyone out. Protect them with strong credentials and monitor their use.
- **Security defaults** in Entra ID turn on a baseline of protections, including MFA registration, for tenants that do not use Conditional Access.
- Set up billing alerts early, and use a shared mailbox, not one person's email, as the account owner contact.

### In practice
- A small company signs up for Azure. The first administrator enables MFA, creates two emergency access accounts, and assigns day-to-day admins the narrowest role that fits.
- Check who holds roles on a subscription, and look for anything unexpected:

```bash
az role assignment list --scope "/subscriptions/<subscription-id>" --output table
```

- Give an AWS account a readable sign-in name, so staff can recognise it:

```bash
aws iam create-account-alias --account-alias example-company-prod
```

### Common mistakes
- Using the root user or a Global Administrator account for daily work.
- Registering the account to one person's personal email. If that person leaves, the company loses control.
- Creating emergency access accounts and never checking that they still work.

### Key terms
- **Root user**: the original AWS account identity with unrestricted access.
- **Global Administrator**: the highest-privilege role in Microsoft Entra ID.
- **Emergency access account**: a protected account kept for when normal sign-in fails.
- **Security defaults**: a Microsoft baseline of identity protections.

## Lesson 6: Subscription limits and quotas

Every Azure subscription and AWS account has limits on how much of each service it can use. You will hit one on the day a project needs ten more virtual machines, so learn where the limits are and how to ask for more before that day arrives.

### Key ideas
- A **quota** (also called a service limit) caps how many of a resource a subscription or account may create, such as virtual CPU cores, public IP addresses or storage accounts.
- Limits protect you from runaway bills and protect the provider from sudden demand. A new subscription or account usually starts with low defaults.
- Most limits apply **per region**. Having room in one region does not give you room in another.
- Some quotas are **adjustable**: you request an increase and the provider approves it, often within minutes for small changes. Others are **hard limits** that no request can raise, and the answer is to design around them, for example by adding another subscription or account (see lesson 4).
- Azure counts virtual CPUs in the Compute quotas for each region, with a total regional limit plus a limit for each VM family. Check both.
- AWS manages limits through **Service Quotas**, one place to view and request increases for most services. EC2 vCPU limits are grouped by instance family type.
- Quotas are not the same as spending. A high quota does not cost anything until you create resources, but it does allow a mistake or an attacker to create a lot of them. Do not raise a quota far beyond what you need.

### In practice
- A team plans to deploy 40 virtual machines at once. The deployment fails with a quota error. The administrator looks at current usage against the limit and files an increase request before retrying.
- Show Azure vCPU usage against the limit for a region:

```bash
az vm list-usage --location eastus --output table
```

- In the Azure portal, search for **Quotas**, choose **Compute**, pick the subscription and region, and request a new limit for the VM family. Small increases are often approved automatically; large ones may open a support case.
- List AWS EC2 quotas for the current Region, then request an increase:

```bash
aws service-quotas list-service-quotas --service-code ec2 \
  --query "Quotas[?contains(QuotaName,'Running On-Demand Standard')].[QuotaName,QuotaCode,Value]" \
  --output table

aws service-quotas request-service-quota-increase \
  --service-code ec2 --quota-code <quota-code> --desired-value 256
```

- Check quotas as part of planning a launch, not during the launch. An increase request is not always instant, especially for GPU or very large VM sizes.

### Common mistakes
- Finding out about a quota when a production deployment fails at the worst moment.
- Checking the limit in one region and deploying in another.
- Requesting an enormous increase "just in case". Ask for what the plan needs, with some headroom.
- Treating a hard limit as something support can change, instead of redesigning across more subscriptions or accounts.

### Key terms
- **Quota**: the maximum number of a resource a subscription or account may use.
- **Adjustable limit**: a quota you can ask the provider to raise.
- **Hard limit**: a fixed maximum that cannot be raised.
- **Service Quotas**: the AWS service for viewing and requesting quota increases.
- **vCPU quota**: the cap on virtual CPU cores you can run in a region.
