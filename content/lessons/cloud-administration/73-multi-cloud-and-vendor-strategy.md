# Module 73: Multi-Cloud and Vendor Strategy

Sooner or later you work with a cloud that is not the one you learned. A company you merge with is on AWS, a customer insists on Google Cloud, or a manager asks whether you are "locked in" to Azure. This module compares the three big providers, shows how to map a service from one to another, explains lock-in and portability honestly, covers when using more than one cloud makes sense, and ends with the skills that carry across. Azure is the main example, with the AWS and Google Cloud equivalents named alongside. Service names and limits change often, so check the provider's current documentation before you commit to a design.

## Lesson 1: Azure, AWS and Google Cloud compared

Imagine you have just joined a company as a cloud administrator. You learned Azure, but the team you inherit runs half its servers on Amazon Web Services (AWS), and a new customer project is being built on Google Cloud. Nobody expects you to know all three. They do expect you to find your way around quickly, and that depends on understanding what the providers share and where they differ. By the end of this lesson you should be able to explain how the three big providers organise accounts, identity and networks, and to check which account you are working in before you change anything.

### The same building blocks under different names

Azure, AWS and Google Cloud all sell the same basic ingredients. You can rent a virtual machine, store files as objects, run a managed database, build a private virtual network, control who may do what, collect logs and metrics, and run containers on managed Kubernetes. If you understand what a virtual machine or a subnet is, you understand it on all three. What changes is the name on the button, the default settings and the limits.

That is why it helps to learn concepts first and product names second. A **virtual network** is a private network inside the cloud, where your servers get private addresses. On Azure it is a Virtual Network (VNet), on AWS a Virtual Private Cloud (VPC), and on Google Cloud also a VPC network. The job is identical, but, as you will see below, the details of how far the network reaches are not.

### How each provider groups your resources

The first real difference you meet is how each provider organises what you own. Every cloud needs a top-level boundary for identity and billing, a unit that holds resources, and a way to group units for policy.

On Azure, your company has a **tenant**, which is its directory of users in Microsoft Entra ID. Beneath it you can create **management groups**, which collect subscriptions so you can apply rules to many at once. A **subscription** is the unit that holds resources and receives the bill, and inside it a **resource group** holds the resources that belong to one application or lifecycle.

On AWS the top is an **organization**, managed by AWS Organizations. Under it sit **accounts**, and an account is both the container for resources and the main security and billing boundary. Accounts can be arranged into organizational units. AWS has a Resource Groups service, but it is an optional way to collect resources by tag, not a container every resource must sit in, so you mostly group resources with tags.

On Google Cloud the top is also an **organization**. Beneath it you can create **folders**, and the unit that holds resources and billing is the **project**. A common beginner mistake is to treat an Azure subscription, an AWS account and a Google Cloud project as identical. They play the same role, as the main container, but the surrounding structure differs.

| Idea | Azure | AWS | Google Cloud |
| --- | --- | --- | --- |
| Top of the structure | Tenant | Organization | Organization |
| Grouping for policy | Management groups | Organizational units | Folders |
| Unit that holds resources and billing | Subscription | Account | Project |
| Extra grouping inside | Resource group | Tags | Labels |

### How identity and permissions differ

Identity is where administrators most often get caught out. On Azure, people and applications live in Microsoft Entra ID, and you grant access with Azure role-based access control (RBAC). A **role assignment** says: this person or group has this role at this scope, where the scope might be a management group, subscription, resource group or single resource. Access flows downwards, so a role at the subscription applies to everything in it.

AWS handles this inside each account with Identity and Access Management (IAM). You create users and **roles**, and you attach **policies**, which are documents written in JSON that list allowed and denied actions on named resources. A role is something a person or a service temporarily assumes, rather than a standing identity. Google Cloud also calls its system IAM, but you bind a role to a principal (a user, group or service account; older documentation calls this a member) on a resource in the hierarchy, and permissions are inherited from organization to folder to project.

All three follow the same principle of least privilege: give only the access a job needs. The mechanics differ, so a permission model you build on one cannot simply be copied to another.

### Networks and regions behave differently

Each provider divides the world into **Regions**, which are geographic areas containing data centres. Azure and AWS split a Region into **Availability Zones**, physically separate data centres with independent power and cooling, and Google Cloud calls them **zones**. Spreading a workload across zones protects it from one building failing.

The reach of a virtual network differs, and it changes your design. An Azure VNet belongs to one Region. An AWS VPC also lives in one Region, with each subnet inside a single Availability Zone. A Google Cloud VPC network is global: one network can span Regions, and only its subnets are regional. So to join two Regions on Azure or AWS you must connect two networks, while on Google Cloud they can sit in one network. Neither is better; you simply have to design for the one you are on.

### Where each one is usually chosen

People often say Azure suits organisations already built on Microsoft 365, Windows Server and Active Directory, because identity and licensing connect neatly. AWS offers a very wide list of services. Google Cloud is known for data analytics and Kubernetes. These are tendencies, not rules, and each provider is strong in many areas. Choose using the needs of the workload, the skills of the team and what the contract offers. A team that already knows Azure well will usually be more productive and safer on Azure than on a platform with a slightly better feature, because mistakes in an unfamiliar console are easy to make and expensive to fix.

### In practice

You are asked to check a virtual machine on each cloud. The portals look different, but the command-line tools follow the same pattern, so learn the three:

```bash
az vm list --output table          # Azure CLI
aws ec2 describe-instances         # AWS CLI
gcloud compute instances list      # Google Cloud CLI
```

Before you run anything that changes resources, confirm where you are. `az account show` prints the subscription and tenant you are signed in to. `aws sts get-caller-identity` returns the account number and the identity making the call. `gcloud config list project` shows the active project.

```bash
az account show
aws sts get-caller-identity
gcloud config list project
```

If the output names the test subscription, you can carry on. If it names production, stop and switch first. When a colleague says "we need a VM", ask the same questions on any cloud: which Region, what size, which network, who can sign in and how is it backed up.

### Common mistakes

- Assuming a feature with the same name works the same way on each provider.
- Treating a subscription, account or project as the same thing as a resource group.
- Running a command against the wrong account because you did not check first.
- Choosing a provider for one headline feature without checking the rest of the design.

### Key ideas

- All three providers offer the same core categories: compute, storage, networking, identity, monitoring and managed Kubernetes.
- Grouping differs: tenant, subscription and resource group on Azure; organization and account on AWS; organization, folder and project on Google Cloud.
- Identity differs: Azure role assignments at a scope, AWS IAM policies in JSON, Google Cloud role bindings inherited down the hierarchy.
- An Azure VNet and an AWS VPC are regional, and a Google Cloud VPC network is global.
- Always check which account, subscription or project you are in before you change anything.

### Key terms

- **Provider**: a company that sells public cloud services.
- **Tenant, organization**: the top-level boundary for identity and billing in a provider.
- **Subscription, account, project**: the unit that holds resources and is billed.
- **Region**: a geographic area with one or more data centres.
- **Availability Zone**: a separate data centre inside a Region, called a zone on Google Cloud.

## Lesson 2: Mapping equivalent services

When a team moves a workload, or adds a second cloud, the first question is always the same: "What is the thing we already use called over there?" Answering it for fifty resources is the job of a service map. By the end of this lesson you will be able to build one from an existing design, judge how close each match really is, and spot the gaps that need a decision before work starts.

### Start from the job, not the name

A **service map** is a table that shows which service on one cloud does the same job as a service on another. The mistake beginners make is to start from names and search for lookalikes. Start instead from the job: "this resource stores files that users upload", "this resource runs our container images", "this resource holds database passwords". Describe the job in plain words, then find what the other platform offers for it.

Suppose a small company runs an online booking system on Azure. It has a virtual machine running the web server, a Blob Storage container for uploaded documents, an Azure SQL database, a virtual network, a Key Vault holding passwords and Azure Monitor collecting logs. Each of those is a job. The map answers, for each, what the AWS and Google Cloud answer is.

### The common pairs

For the building blocks you meet most, the pairs are well established:

| Job | Azure | AWS | Google Cloud |
| --- | --- | --- | --- |
| Virtual machine | Virtual Machines | EC2 | Compute Engine |
| Object storage | Blob Storage | S3 | Cloud Storage |
| Private network | Virtual Network | VPC | VPC network |
| Managed relational database | Azure SQL Database | RDS | Cloud SQL |
| Managed Kubernetes | AKS | EKS | GKE |
| Small functions on demand | Azure Functions | Lambda | Cloud Run functions |
| Monitoring and logs | Azure Monitor | CloudWatch | Google Cloud Observability |
| Secrets and keys | Key Vault | KMS and Secrets Manager | Cloud KMS and Secret Manager |

Notice that the last row is not one-to-one. Azure Key Vault holds keys, secrets and certificates in one service, while AWS and Google Cloud split keys and secrets into two services. That is exactly the kind of difference a map must record, because it changes how many things you have to set up and secure.

Microsoft publishes its own comparison of Azure and AWS services in the Azure Architecture Center, and the other providers publish similar guides. Use them as a starting point, then confirm against the current documentation, because both names and features change.

### Identity and governance map loosely

Identity does not map cleanly, because the models differ. An Azure role assignment at a scope corresponds roughly to an AWS IAM policy attached to a role, and to a Google Cloud role binding. A **managed identity** in Azure, which lets a VM or app authenticate without a stored password, corresponds to an IAM role for the service on AWS and a service account on Google Cloud.

Governance tools pair up in a similar loose way. AWS CloudTrail records who did what, and the Azure equivalent is the Activity log. AWS Config and Azure Policy both check configuration against rules, but Azure Policy can also deny or fix resources at creation. So your map should state not only the equivalent, but how it differs. For example, say whether the equivalent can block a bad change before it happens or only report it afterwards.

### Matches are rarely identical

Even a direct pair differs in limits, pricing model, default settings and supported features. Two object stores both hold files, but their storage tiers have different names, different minimum storage periods and different retrieval charges. Two Kubernetes services both run containers, but they differ in upgrade handling, networking choices and integrations.

So give every row a rating. A **direct match** needs only a note about naming. A **partial match** works but lacks a feature you rely on, so write down what is missing and the workaround. A **gap** has no sensible equivalent, such as a managed service that exists on only one provider. Gaps are where design decisions are made: use a different service, run an open source tool yourself, or change the design. Each choice has a cost. A self-managed tool means your team patches, backs up and monitors it, so a gap that looks small on the map can turn into a permanent piece of work.

### Build the map from a real inventory

Do not build the map from memory, because memory favours the big, visible services and forgets the small ones that the workload quietly depends on. List what exists first, then map each item. On Azure you can export an inventory:

```bash
az resource list --output table
```

The output has one row per resource, with its name, resource group, location and type, such as `Microsoft.Storage/storageAccounts`. Group the rows by type, and each type becomes a row in your map. This also catches the forgotten items, such as logging, backup vaults and DNS zones, which people tend to leave out when they only think about servers.

### In practice

You inherit a design with twelve resource types. You paste them into a table with four columns: job, Azure service, AWS service and notes. For the virtual network row, the note says "VNets are regional on both Azure and AWS, but AWS subnets are tied to one zone, so address planning differs". For the Key Vault row, it says "split into KMS and Secrets Manager, two sets of permissions". For one row, a managed Azure service with no AWS counterpart, you mark "gap: needs an open source replacement or a redesign" and raise it with the team early, before the migration plan is signed off.

### Common mistakes

- Mapping only compute and forgetting identity, networking, logging and backup.
- Assuming a name match means a feature match.
- Leaving out cost and limits when comparing.
- Treating a partial match as a direct one.

### Key ideas

- A service map links services across providers by the job they do.
- Start from an inventory of what exists, then map every item.
- Rate each row as a direct match, a partial match or a gap, and record the difference in the notes.
- Identity and governance services map loosely and need extra care.
- Gaps are the items that need a design decision.

### Key terms

- **Service map**: a table of equivalent services across providers.
- **Equivalent**: a service that does the same job, though often not identically.
- **Gap**: a need with no direct match on the other platform.
- **Managed identity**: an Azure identity for a resource that needs no stored password.

## Lesson 3: Lock-in and portability

Every cloud decision has a quiet second question inside it: how hard would it be to undo? A company that builds on one provider's special services may later find that leaving would take a year and a large bill. By the end of this lesson you will be able to say what lock-in is, name its different kinds, judge which services are easy to move, and explain why avoiding lock-in completely is rarely a good idea.

### What lock-in means

**Vendor lock-in** means that switching away from a provider would cost a lot of time or money. It is not a fault of any provider, and you create it yourself with ordinary choices. Choosing a managed database instead of installing one on a VM saves work every day, but your application may now depend on features only that database has. That dependence is lock-in.

Some lock-in is perfectly sensible. If a team gets a working product to market months sooner by using a provider's managed service, that speed was worth something. The aim is to know where your lock-in is and accept it deliberately, not to remove it all.

### The four kinds of lock-in

Lock-in is not only about technology, and administrators are often asked about the others too.

**Technical lock-in** appears when you use a service that only one provider offers, or one that behaves differently elsewhere. A serverless function written against one provider's event format needs changes to run on another.

**Data lock-in** comes from the weight of your data. Moving ten terabytes out of a cloud takes time, and providers usually charge for **egress**, which is data leaving their network. Bringing data in is generally free, while taking it out is not, so the bill for an exit grows with the amount you store. Check the current pricing page before you plan a large move.

**Skills lock-in** means your team knows one platform well and would need months to be as productive on another. It is easy to overlook, and it is often the real obstacle.

**Contractual lock-in** comes from commitments. If you agreed to spend a fixed amount over three years, or bought reserved capacity, leaving early means paying for something you no longer use.

### Portability: what moves easily

**Portability** is how easily a workload can run somewhere else. A simple way to judge it is to ask how much of the workload is specific to one provider.

A virtual machine is fairly portable. It runs an operating system you control, and you can rebuild it on another cloud, though disk formats and network settings need adjusting. A container is more portable still, because the image packages the app with what it needs, and Kubernetes behaves similarly on all three providers. A database that speaks a standard, such as PostgreSQL or MySQL, can be dumped and restored elsewhere. A proprietary serverless service, a provider's own message queue or a specialised analytics database is the least portable, because the code is written around its particular behaviour.

None of this makes the portable choices better. A managed database costs you some portability and saves you backups, patching and failover work. Think of it as a trade: speed and lower effort now, in return for effort at exit time.

### Open standards reduce the cost

Choosing open standards keeps the exit door wider. Containers and Kubernetes, SQL databases, the Terraform and OpenTofu tools for infrastructure as code, and OpenTelemetry for monitoring data are all supported across providers. Using them means the skills, scripts and designs you build keep their value.

Be careful with the claim that a multi-provider tool makes your code portable. Terraform runs against many clouds, but the resources you describe are specific to each. An Azure storage account and an AWS S3 bucket are written differently:

```hcl
resource "azurerm_storage_account" "data" {
  name                     = "stexampledata001"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = "northeurope"
  account_tier             = "Standard"
  account_replication_type = "LRS"
}
```

The `azurerm_` prefix tells Terraform this resource belongs to the Azure provider. To move to AWS you would rewrite it as an `aws_s3_bucket`. The tool and the workflow transfer. The definitions do not.

### Why total independence is not the goal

You could build every system to run unchanged on three clouds, using only features all three share. The cost is high. You would give up each provider's best services, write extra tooling yourself and need skills on all three. For most organisations that is more expensive than the lock-in it avoids. A better approach is to accept lock-in where the benefit is clear, keep it low for the most critical data, and keep a plan for leaving. Ask of each major service: if this provider doubled its price or closed our account tomorrow, what would we do, and how long would it take? A good answer is a written plan, not confidence.

### In practice

You list a workload's services in a table and rate each for the effort to replace it. The VM-based web server is easy, because it can be rebuilt from a script. The PostgreSQL database is moderate: a dump and restore works, but you must plan the downtime. The provider-specific event service is hard, because the application code calls it directly. Write the reason next to each rating.

Then take two actions that are cheap now and valuable later. First, keep backups of critical data in a format you can read elsewhere, and test the restore on a different platform. A backup you have never restored is only a hope. Second, read the contract for commitment terms, so you know what leaving early would cost before anyone proposes it.

### Common mistakes

- Treating all lock-in as bad and refusing useful managed services.
- Believing a multi-provider tool makes the code itself portable.
- Ignoring egress cost and time when sizing an exit.
- Never testing whether your data can actually be exported.

### Key ideas

- Lock-in is the cost of switching away, and some of it is a sensible price for speed.
- It comes in four kinds: technical, data, skills and contractual.
- VMs, containers and standard databases move more easily than proprietary services.
- Egress charges and data volume make the exit slow and expensive.
- Open standards help, but Terraform definitions are still provider-specific.
- A written, tested exit plan is cheaper than being surprised later.

### Key terms

- **Vendor lock-in**: the cost of switching away from a provider.
- **Portability**: how easily a workload can run on another platform.
- **Egress**: data leaving a provider's network, usually charged.
- **Exit plan**: a written, tested way to move away from a provider.

## Lesson 4: When multi-cloud makes sense

A manager says, "Let us use two clouds so we are never stuck with one." It sounds like a safe plan. In practice it doubles a lot of the work, and many companies that try it find the extra cost bigger than the risk it removed. By the end of this lesson you should be able to tell good reasons for multi-cloud from weak ones, explain what it adds to your workload as an administrator, and set up the basics that keep two clouds manageable.

### Multi-cloud and hybrid are different things

**Multi-cloud** means using services from more than one public cloud provider, for example Azure and AWS. **Hybrid cloud**, covered in the module on hybrid cloud and Azure Arc, mixes on-premises systems with a public cloud. A company can be one, the other, or both. This lesson is about the first.

There is also a difference between multi-cloud by design and multi-cloud by accident. Many organisations are in the second group. A merger brings in a company that already runs on AWS. A team starts using Google Cloud for analytics without telling anyone. Planning for a second cloud on purpose is a different job from tidying up the one you drifted into.

### Good reasons

A strong reason is usually specific. A company acquires another one whose systems run on a different cloud, and moving them would take a long time and risk breaking them. A customer or regulator requires a particular provider for particular data. A required service exists on only one provider, such as a particular analytics or AI service your product depends on. Or a business decides that one critical function must not depend on a single provider, and is willing to fund the work that takes.

Each of these has a named workload and a clear benefit. That is the test: can you point at the workload and say why it needs the second cloud?

### Weak reasons

"To avoid lock-in" is the most common weak reason, because on its own it has no plan. Using two clouds does not remove lock-in; it gives you two sets of it. "To get the best price" is also weak when the cost of running two platforms, including staff time, is higher than the discount you hoped for.

Resilience deserves a closer look, because it sounds convincing. The failures a team is most likely to meet are of a single zone or Region, and a design that spans several zones or two Regions of the same provider handles those. Failing over between providers means keeping two copies of the data in step, two network setups and two deployments, and testing the switch regularly. Very few teams do that well, and an untested failover plan is worse than none, because people believe in it.

### What a second cloud adds to your work

Every extra cloud multiplies several jobs. You need a second identity setup, with its own users, roles and approval process. You need a second network design, with its own firewalls and routing. You need separate monitoring, separate backup and separate security baselines, and your team needs the skills for both. Policies you wrote for Azure, such as requiring tags or blocking public storage, have to be written again in each cloud's own language.

For this reason, decide per workload, not per company. Keep most things on the main cloud and use the second only where there is a clear reason.

### Connecting clouds safely

When two clouds must talk, you have three main choices. You can join their private networks with a VPN tunnel across the internet. You can order a private circuit through a network provider, which gives steadier speed and does not use the public internet. Or you can avoid joining the networks and let the workloads call each other's public APIs, protected by authentication.

If you join networks, check the address ranges first. Two private networks that both use `10.0.0.0/16` cannot route to each other, because a packet for `10.0.1.5` would not know which network it belongs to. Plan the ranges together before building anything:

| Cloud | Network | Address range |
| --- | --- | --- |
| Azure | Production | 10.10.0.0/16 |
| AWS | Partner | 10.20.0.0/16 |

Changing a network's range after servers are running in it is painful, so this is worth doing first.

### Keep shared concerns in one place

You can keep two clouds manageable by choosing one place for the things everyone touches. Use a single identity provider for sign-in, so staff have one account and a leaver loses access to both clouds at once. This is done through **federation**: each cloud trusts the central provider to say who someone is. Send logs from both clouds to one monitoring tool so an investigator does not have to search two places. Express policies as code in one repository. And keep a cost report per provider, so the extra spending is visible.

### In practice

A retailer acquires a smaller shop that runs its website on AWS. The administrator's first move is not to migrate it. She records the AWS accounts, joins them to the central sign-in so staff use one identity, forwards the AWS logs to the existing monitoring tool, and checks the address ranges so a future connection to Azure will work. Only then does the team decide, workload by workload, what to move and what to leave.

### Common mistakes

- Going multi-cloud for resilience without the skills or time to test failover.
- Connecting networks that use the same private address range.
- Creating separate identity stores that drift apart.
- Forgetting that security baselines and policies must be built twice.

### Key ideas

- Multi-cloud means more than one public cloud, and hybrid means cloud plus on-premises.
- Good reasons are specific: an acquisition, a customer or regulator, a unique service or a funded critical function.
- Avoiding lock-in or saving money, with no plan, are weak reasons.
- Multiple Regions of one provider usually give better resilience for far less work.
- A second cloud multiplies identity, network, monitoring and security work.
- Share one identity provider, one log destination and one set of policies where possible.

### Key terms

- **Multi-cloud**: using more than one public cloud provider.
- **Hybrid cloud**: combining on-premises systems with a public cloud.
- **Federation**: trusting one identity provider to sign people in to several systems.
- **Overlapping address space**: two networks using the same private ranges, which prevents routing between them.

## Lesson 5: Skills and tooling

You have learned one cloud well, and now a job or a project needs another. How long will it take, and what should you do first? The encouraging answer is that most of what you know carries over. By the end of this lesson you should be able to separate the skills that transfer from the ones you look up, name the tools that work on every provider, and follow a simple routine that makes a new platform familiar in a few weeks.

### What carries over and what you look up

Think of cloud knowledge in two layers. The lower layer is concepts, and they are the same everywhere. How an IP address and a subnet work, what CIDR notation means, how routing and DNS find a destination, why you give people the least access they need, how encryption protects data at rest and in transit, why backups must be tested, how alerts and logs show a problem, and how to watch costs. A person who knows these can read a new provider's documentation and understand it. When you meet a service you have never heard of, ask which of these familiar problems it solves, and the unfamiliar name loses most of its mystery.

The upper layer is provider-specific detail: where a setting lives in the portal, the exact name of a command, the syntax of a policy, the default limits and the pricing rules. You are not expected to remember these. You look them up, and you will keep looking them up for your whole career, because they change.

This is why employers value understanding over product names. An administrator who knows what a virtual network must achieve can build one on AWS the first time, slowly, using the documentation. An administrator who only memorised portal clicks is lost when the screen changes.

### Tools that work across providers

Several widely used tools are not tied to one cloud. **Terraform** and **OpenTofu** describe infrastructure in files and apply them to many providers, as module 52 showed, though each provider's resources are written separately. **Ansible** configures servers by running a list of tasks. **Kubernetes** runs containers in much the same way on AKS, EKS and GKE. **Git** keeps the history of your files whatever they describe. **Prometheus** and **OpenTelemetry** collect monitoring data in open formats.

Learning these pays twice, and they are also what many job advertisements for cloud roles list, whichever provider the employer uses. They help in your current job, and they make a move to another cloud smaller, because the way you work stays the same.

### Learning a new cloud by repeating a known exercise

The fastest way to learn a second platform is to repeat the same exercise you already know. For example, build this small environment on the new cloud:

1. Create a private network with one subnet.
2. Launch a small virtual machine in it.
3. Store a file in object storage.
4. Give a test user a least-privilege role that can read that file only.
5. Turn on logging and find your own actions in the log.
6. Delete everything.

Because you already know what each step should achieve, you learn the new names and screens, not the ideas. Step six matters. Default settings and free allowances differ between providers, and an unfamiliar platform is where forgotten test resources cost money. Check the pricing page and set a budget alert before you begin.

### Keep a cheat sheet

A short personal reference that compares commands saves a lot of time. Build it as you learn, using real commands you have run:

| Task | Azure CLI | AWS CLI | Google Cloud CLI |
| --- | --- | --- | --- |
| Show who you are | `az account show` | `aws sts get-caller-identity` | `gcloud auth list` |
| List networks | `az network vnet list` | `aws ec2 describe-vpcs` | `gcloud compute networks list` |
| List storage | `az storage account list` | `aws s3 ls` | `gcloud storage buckets list` |

Build the table from commands you have actually run, because copied tables hide differences. Even this one needs a warning. `az storage account list` lists storage accounts, which can hold many containers, while `aws s3 ls` lists buckets directly. The commands do similar jobs, not identical ones, so add a note column for the differences you discover.

### Certifications and documentation

Each provider has its own entry-level certification: Azure Fundamentals (AZ-900), AWS Certified Cloud Practitioner and Google Cloud Digital Leader. They are useful as a structured way to learn the services and vocabulary of one platform, and they show an employer you have done so. Each provider also publishes documentation, hands-on labs and some form of free tier or trial credit. The offers and their limits change, so read the current terms on the provider's own site before you rely on one.

### Documents that help any team

Whatever cloud you use, a few documents make a team faster: a service map like the one in lesson 2, a naming standard so resources are easy to recognise, a tagging standard so cost and owners are visible, a landing zone design that describes the prepared, governed starting environment for workloads, and runbooks that say how to handle common jobs and incidents. Writing them in plain language for your teammates also proves that you understood the platform. Keep them short and in one shared place, and update them when something changes, because an outdated standard that people stop trusting is worse than none. New staff should be able to read them on their first day and make a safe change by the end of the week.

### In practice

A system administrator moves from an Azure team to one that runs mostly on AWS. In week one she runs the six-step exercise in a sandbox account, checking `aws sts get-caller-identity` before every session so she never touches production. She adds each new command to her cheat sheet. In week two she reads the team's tagging standard and compares it with the one she knew. By week three she is reviewing real changes and asking better questions, because the concepts were already hers.

### Common mistakes

- Learning product names without the concept underneath.
- Treating a second cloud as a copy of the first and skipping its documentation.
- Leaving test resources running on an unfamiliar platform.
- Building skills in one provider only and having no way to show the rest.

### Key ideas

- Concepts such as networking, identity, encryption, backup, monitoring and cost transfer between clouds.
- Console layouts, command names, policy syntax and limits are provider-specific and are looked up.
- Terraform, OpenTofu, Ansible, Kubernetes, Git and OpenTelemetry work across providers.
- Repeat a known exercise on the new platform and delete everything afterwards.
- A command cheat sheet should record the differences, not only the names.

### Key terms

- **Transferable skill**: knowledge that applies on every provider, such as networking or least privilege.
- **Infrastructure as code**: describing resources in files that a tool applies.
- **Landing zone**: a prepared, governed starting environment for workloads.
- **Cheat sheet**: a short personal reference comparing commands.
