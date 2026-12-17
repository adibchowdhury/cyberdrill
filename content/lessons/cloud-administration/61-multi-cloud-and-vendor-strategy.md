# Module 61: Multi-Cloud and Vendor Strategy

Sooner or later you work with a cloud that is not the one you learned. A company you merge with is on AWS, a customer insists on Google Cloud, or a manager asks whether you are "locked in" to Azure. This module compares the three big providers, shows how to map a service from one to another, explains lock-in and portability honestly, covers when using more than one cloud makes sense, and ends with the skills that carry across. Azure is the main example, with the AWS and Google Cloud equivalents named alongside. Service names and limits change often, so check the provider's current documentation before you commit to a design.

## Lesson 1: Azure, AWS and Google Cloud compared

Azure, Amazon Web Services (AWS) and Google Cloud are the three largest public cloud providers. They sell the same kinds of building blocks (compute, networking, storage, identity) under different names and with different defaults.

### Key ideas
- All three offer the same core categories: virtual machines, object storage, managed databases, virtual networks, identity and access management, monitoring, and managed Kubernetes.
- The **grouping** of resources differs. Azure uses a tenant, management groups, subscriptions and resource groups. AWS uses an organization, accounts and, loosely, tags. Google Cloud uses an organization, folders and projects.
- **Identity** differs. Azure uses Microsoft Entra ID and role assignments at a scope. AWS uses IAM users, roles and policies written in JSON, inside each account. Google Cloud uses IAM roles bound to members at the organization, folder or project level.
- A **virtual network** is regional in Azure, a Google Cloud VPC is global, and an AWS VPC lives in one Region. These details change how you design connectivity.
- Each provider has Regions made of separate data centres. Azure and AWS use **Availability Zones** inside a Region, and Google Cloud has **zones** inside a Region.
- Strengths tend to be different. Azure fits organisations already using Microsoft 365, Windows Server and Active Directory. AWS has the longest history and the widest service list. Google Cloud is well known for data analytics and Kubernetes. Treat that as a starting point, not a rule.

### In practice
- Learn the command-line tool of each provider, because the portal looks different but the commands show the same ideas:

```bash
az vm list --output table          # Azure CLI
aws ec2 describe-instances         # AWS CLI
gcloud compute instances list      # Google Cloud CLI
```

- Check which account, subscription or project you are in before changing anything. Each tool has a command for it:

```bash
az account show
aws sts get-caller-identity
gcloud config list project
```

- When someone says "we need a VM", ask the same questions on any cloud: which Region, how big, which network, who can sign in, and how it is backed up.

### Common mistakes
- Assuming a feature with the same name works the same way on each provider.
- Treating the account or subscription as the same thing as a resource group.
- Running a command against the wrong account because you did not check first.
- Choosing a provider because of one headline feature without checking the rest of the design.

### Key terms
- **Provider**: a company that sells public cloud services.
- **Tenant, organization**: the top-level boundary for identity and billing in a provider.
- **Subscription, account, project**: the unit that holds resources and is billed.
- **Region**: a geographic area with one or more data centres.

## Lesson 2: Mapping equivalent services

A **service map** is a table showing which service on one cloud does the same job as a service on another. It is the first thing you build when a team moves between clouds, and it turns an unfamiliar platform into a familiar one.

### Key ideas
- Map by **job to be done**, not by name. Start from "what does this resource do for the workload?"
- Common pairs: Azure Virtual Machines, Amazon EC2, and Compute Engine; Azure Blob Storage, Amazon S3, and Cloud Storage; Azure Virtual Network, Amazon VPC and Google VPC; Azure SQL Database, Amazon RDS, and Cloud SQL; Azure Kubernetes Service, Amazon EKS, and Google Kubernetes Engine; Azure Functions, AWS Lambda and Cloud Run functions.
- Identity maps loosely. Azure role assignments correspond to AWS IAM policies attached to roles and to Google Cloud role bindings. Managed identities in Azure correspond to IAM roles for services on AWS and service accounts on Google Cloud.
- Monitoring maps to Azure Monitor, Amazon CloudWatch and Google Cloud Observability. Key management maps to Azure Key Vault, AWS Key Management Service plus Secrets Manager, and Cloud KMS plus Secret Manager.
- An equivalent is rarely identical. Limits, pricing models, default settings and supported features differ. Record the **difference** for every pair, not only the name.
- Some services have **no direct equivalent**. These are the gaps that need a design decision.

### In practice
- Build the table in four columns: the job, the Azure service, the AWS service and the notes.

| Job | Azure | AWS | Notes |
|---|---|---|---|
| Virtual machine | Virtual Machines | EC2 | Image formats and sizes differ |
| Object storage | Blob Storage | S3 | Access tiers are named differently |
| Private network | Virtual Network | VPC | Azure VNets are regional; AWS VPCs are per Region |
| Secrets | Key Vault | Secrets Manager | Access is controlled by different policy models |

- Take the existing design and list every resource first, then map each one. Export the Azure inventory:

```bash
az resource list --output table
```

- Mark each row as direct match, partial match or gap, and say what the gap needs (a different service, a self-managed tool, or a redesign).

### Common mistakes
- Mapping only the compute and forgetting identity, networking, logging and backup.
- Assuming a name match means a feature match.
- Leaving out cost and limits when comparing.
- Treating a partial match as a direct one.

### Key terms
- **Service map**: a table of equivalent services across providers.
- **Equivalent**: a service that does the same job, though often not identically.
- **Gap**: a need with no direct match on the other platform.

## Lesson 3: Lock-in and portability

**Vendor lock-in** means switching away from a provider would cost a lot of time or money. Some lock-in is normal and sensible. The goal is to know where it is and decide about it on purpose.

### Key ideas
- Lock-in comes in kinds: **technical** (you use a service only one provider offers), **data** (moving large volumes out is slow and can cost egress fees), **skills** (your team knows one platform), and **contractual** (committed spend or reserved capacity).
- **Portability** is how easily a workload can run somewhere else. Virtual machines, containers and standard databases (PostgreSQL, MySQL) move more easily than a proprietary serverless service.
- Managed services give you speed and less work to run, and cost you some portability. This is a trade-off, not a mistake.
- **Egress** is data leaving a provider's network, which is usually charged. Check the current pricing before planning a large move.
- Open standards help: containers, Kubernetes, Terraform, OpenTelemetry, SQL and standard protocols.
- Full independence is expensive. Building every system to run unchanged on three clouds means giving up the best features of each and doing more work yourself.

### In practice
- List the services a workload uses and rate each for how hard it would be to replace: easy, moderate or hard. Write down the reason.
- Keep infrastructure as code (module 48) in a tool that supports many providers, such as Terraform or OpenTofu, but remember the resource definitions are still provider specific:

```hcl
resource "azurerm_storage_account" "data" {
  name                     = "stexampledata001"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = "northeurope"
  account_tier             = "Standard"
  account_replication_type = "LRS"
}
```

- Keep backups of critical data in a format you can read elsewhere, and test the export.
- Review contracts for commitment terms before assuming you can leave.

### Common mistakes
- Treating all lock-in as bad and refusing useful managed services.
- Believing a multi-provider tool makes the code itself portable.
- Ignoring egress cost and time when sizing an exit.
- Never testing whether your data can actually be exported.

### Key terms
- **Vendor lock-in**: the cost of switching away from a provider.
- **Portability**: how easily a workload can run on another platform.
- **Egress**: data leaving a provider's network.
- **Exit plan**: a written, tested way to move away from a provider.

## Lesson 4: When multi-cloud makes sense

**Multi-cloud** means using services from more than one public cloud provider. **Hybrid cloud** (module 60) mixes on-premises and cloud, which is a different thing. Many organisations end up multi-cloud by accident, through mergers or team choices, which is not the same as designing for it.

### Key ideas
- Good reasons: an acquisition brings a second cloud, a customer or regulator requires a specific provider, a required service exists on only one provider, or a business wants to avoid dependence for a critical function.
- Weak reasons: "to avoid lock-in" without a plan, or "to get the best price" when the cost of running two platforms is higher than the saving.
- Each extra cloud adds work: separate identity setups, separate networks, separate monitoring, separate security baselines and separate skills.
- **Resilience** is a common argument. A single Region outage is better handled with multiple Regions or Availability Zones (module 58) than with a second provider, which is much harder to run well.
- Connect clouds carefully. Options include VPN tunnels between virtual networks, private circuits through a network provider, or only public APIs. Keep address ranges from overlapping.
- Pick one place for shared concerns where you can: a single identity provider for sign-in, one place for logs, and one set of policies expressed as code.

### In practice
- Decide per workload, not per company. Run most things on the main cloud and use the second only where there is a clear reason.
- Check for overlapping address space before connecting two networks. A plan like this avoids a clash:

| Cloud | Network | Address range |
|---|---|---|
| Azure | Production | 10.10.0.0/16 |
| AWS | Partner | 10.20.0.0/16 |

- Federate sign-in so staff use one identity for both clouds, and apply least privilege on each side (module 16).
- Send logs from both clouds to one place, and keep a cost report per provider (module 55).

### Common mistakes
- Going multi-cloud for resilience without the skills or time to test failover.
- Connecting networks that use the same private address range.
- Creating separate identity stores that drift apart.
- Forgetting that security baselines and policies must be built twice.

### Key terms
- **Multi-cloud**: using more than one public cloud provider.
- **Hybrid cloud**: combining on-premises systems with a public cloud.
- **Federation**: trusting one identity provider to sign people in to several systems.
- **Overlapping address space**: two networks using the same private ranges, which prevents routing between them.

## Lesson 5: Skills and tooling

Concepts carry over between clouds far better than product names. A cloud administrator who understands identity, networking, storage and cost can pick up a second platform in weeks, not years.

### Key ideas
- **Transferable skills**: networking (CIDR, routing, DNS), identity and least privilege, encryption, backup and recovery, monitoring and alerting, cost control and scripting.
- **Provider-specific skills**: console layout, command names, policy syntax and limits. These are what you look up.
- Tools that work across providers include Terraform and OpenTofu for infrastructure as code, Ansible for configuration, Kubernetes for containers, Git for versioning and Prometheus or OpenTelemetry for monitoring data.
- Each provider has its own entry-level certification and its own documentation, labs and free tier or trial credit. Check the current offer on the provider's site.
- Documents that help any team: a service map, a naming standard, a tagging standard, a landing zone design and runbooks.

### In practice
- When learning a new cloud, repeat the same exercise you already know: create a network, launch a small VM, store a file, assign a least-privilege role, turn on logs, and delete everything.
- Keep a personal cheat sheet comparing the commands:

| Task | Azure CLI | AWS CLI |
|---|---|---|
| List storage | `az storage account list` | `aws s3 ls` |
| Show who you are | `az account show` | `aws sts get-caller-identity` |
| List networks | `az network vnet list` | `aws ec2 describe-vpcs` |

- Always clean up lab resources and watch the cost on the new platform, because default settings and free allowances differ.
- Write what you learn in plain language for your team, including the service map and the gaps.

### Common mistakes
- Learning product names without the concept underneath.
- Treating a second cloud as a copy of the first and skipping its documentation.
- Leaving test resources running on an unfamiliar platform.
- Building skills in one provider only and having no way to show the rest.

### Key terms
- **Transferable skill**: knowledge that applies on every provider, such as networking or least privilege.
- **Infrastructure as code**: describing resources in files that a tool applies.
- **Landing zone**: a prepared, governed starting environment for workloads.
- **Cheat sheet**: a short personal reference comparing commands.
