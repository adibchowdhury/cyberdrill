# Module 2: Shared Responsibility and Cloud Security Basics

The first security question in any cloud project is "who is responsible for what?". Providers such as Microsoft Azure and Amazon Web Services (AWS) secure a great deal, but never everything, and most cloud breaches come from the customer's side of the line: an open storage container, a weak password, a firewall rule left wide open. This module teaches the shared responsibility model, what each side secures, how the line moves between virtual machines, managed databases and SaaS, and how compliance and data location fit in. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: The shared responsibility model

Security in the cloud is split between the provider and the customer. The provider runs and secures the platform. You secure what you put on it and how you configure it. Microsoft calls this the shared responsibility model, and AWS states it as "security of the cloud" (the provider) and "security in the cloud" (the customer).

{{visual:shared-responsibility-map}}

### Key ideas
- The provider is responsible for the cloud itself: buildings, power, physical hardware and network, and the virtualisation layer.
- The customer is responsible for what they run in the cloud: their data, accounts, access settings and configuration.
- The split is not fixed. It moves depending on the service model (IaaS, PaaS or SaaS), which the later lessons cover.
- Some duties never move to the provider, whichever service you use: your **data**, your **identities and accounts**, and the **devices** people use to reach the cloud.
- The model is a contract-level idea. The provider's own documentation states the exact split for each service, so read it before an audit or a design review.
- "The provider is secure" and "my workload is secure" are different statements. A secure platform can still host an insecure configuration.

### In practice
- A customer asks whether Microsoft will notice if their storage container is public. Microsoft secures the storage service, but making the container public was the customer's setting, so it is the customer's job to find and fix it.
- You can check a setting that sits on your side of the line. This shows whether a storage account allows public access to its blobs (containers):

```bash
az storage account show --name stdemo001 --resource-group rg-demo --query allowBlobPublicAccess
```

- AWS has the matching check for an S3 bucket's public access block:

```bash
aws s3api get-public-access-block --bucket my-demo-bucket
```

### Common mistakes
- Assuming that moving to the cloud moves all security duties to the provider.
- Never reading the provider's documentation on who owns what for each service.
- Treating the shared responsibility model as a one-off diagram instead of a checklist to apply to every new service.

### Key terms
- **Shared responsibility model**: the split of security duties between provider and customer.
- **Security of the cloud**: the provider's duties for the platform and facilities.
- **Security in the cloud**: the customer's duties for their data and configuration.
- **Configuration**: the settings you choose, which are your responsibility.

## Lesson 2: What the provider secures

Whichever service you buy, the provider always secures the foundation. You cannot visit the data centre or change how it works, which is why you rely on the provider's certifications and audit reports.

### Key ideas
- **Physical data centres**: building access, guards, cameras, fire protection, power and cooling.
- **Physical hosts and hardware**: servers, storage devices and drives, including how failed drives are destroyed or wiped.
- **Physical network**: the cabling, switches and routers inside and between data centres.
- **The virtualisation layer** (the hypervisor) that separates one customer's workloads from another's.
- **The platform services** themselves, such as the Azure SQL engine or the AWS S3 service, including their patching and availability for the parts the provider manages.
- Providers prove this through independent audits such as ISO/IEC 27001 and SOC 2 reports. You can read them, but you cannot inspect the data centre yourself.

### In practice
- A manager asks whether the data centre is physically secure. You do not answer from memory. You open Microsoft's Service Trust Portal (for Azure and Microsoft 365) or AWS Artifact (for AWS) and download the current audit reports.
- When Microsoft or AWS patches the host underneath your virtual machine, that is the provider's duty. Your duty starts at the guest operating system.
- Provider outages are also the provider's problem to fix, but the design that survives them is yours. Later modules cover regions and availability zones.

### Common mistakes
- Trying to apply on-premises thinking, such as visiting the data centre. Use audit reports and certifications instead.
- Assuming the provider will protect you from your own misconfiguration. It secures the platform, not your choices on it.
- Quoting an old audit report. Reports are issued for a period, so check the date.

### Key terms
- **Hypervisor**: software that runs virtual machines and keeps customers separate.
- **Service Trust Portal**: Microsoft's site for audit and compliance reports.
- **AWS Artifact**: AWS's portal for compliance reports and agreements.
- **Audit report**: an independent assessment of a provider's controls.

## Lesson 3: What you always secure

Some duties stay with the customer in every service model. These are the tasks people forget, and the ones most often behind real incidents. Microsoft lists three that never move: information and data, devices, and accounts and identities.

### Key ideas
- **Data**: you decide what is stored, who may see it, and whether it is classified, encrypted and backed up. Most services encrypt data at rest by default, but access to it is still your choice.
- **Identities and access**: user accounts, passwords, multi-factor authentication (MFA), roles and permissions. In Azure this is Microsoft Entra ID and Azure role-based access control (RBAC). In AWS it is IAM.
- **Devices**: the laptops, phones and servers that connect to the cloud must be managed and patched.
- **Configuration**: network rules, public access settings, logging and backups.
- **Least privilege**: give each person and service only the access they need.
- Compromised credentials are one of the most common ways attackers get into cloud environments, so protecting identities comes first.

### In practice
- A new administrator account should have MFA before it gets any role. Check the roles currently assigned on a resource group:

```bash
az role assignment list --resource-group rg-demo --output table
```

- The AWS equivalent lists the users in an account, so you can look for accounts that should not exist:

```bash
aws iam list-users --output table
```

- Backups are also yours. A provider keeps its platform running, but it does not know which of your files matter.

### Common mistakes
- Giving every administrator the highest role "to save time".
- Leaving accounts of former staff active.
- Believing default encryption removes the need for access control. Encryption does not stop a user who has permission.

### Key terms
- **Identity**: the account a person or service uses to sign in.
- **MFA**: multi-factor authentication, a second proof of identity beyond a password.
- **RBAC**: role-based access control, permissions granted through roles.
- **Least privilege**: only the access needed for the job.

## Lesson 4: Responsibility by service model

The split between provider and customer moves with the service model. The more the provider manages, the fewer duties you have, but you never reach zero.

### Key ideas
- **On-premises**: you secure everything, including the building and the hardware.
- **IaaS** (for example an Azure virtual machine): the provider secures the hardware and hypervisor. You secure the guest operating system, patches, installed software, network rules, accounts and data.
- **PaaS** (for example Azure SQL Database): the provider also secures and patches the operating system and database engine. You secure the data, the accounts and permissions, and the network access such as firewall rules.
- **SaaS** (for example Microsoft 365 email): the provider secures the application. You manage users, sign-in policies, sharing settings and your data.
- Three duties stay with you in all of them: data, identities and devices.
- Always check the specific service. Even within PaaS, products differ in what you must configure.

### In practice
- Explain the line to auditors with Azure examples:
  - Virtual machine: you patch the OS and control inbound ports.
  - Azure SQL Database: you control who can connect, the firewall rules and the data. Microsoft patches the engine.
  - Microsoft 365 mailbox: you control accounts, MFA and sharing. Microsoft runs the mail service.
- On the managed database, your network duty is visible in its firewall rules:

```bash
az sql server firewall-rule list --resource-group rg-demo --server sql-demo-001 --output table
```

- A rule that allows every address, 0.0.0.0 to 255.255.255.255, is a sign of a duty that was missed.

### Common mistakes
- Patching a PaaS operating system. You cannot, and you do not need to. The provider does it.
- Skipping the database firewall because "it is managed".
- Assuming SaaS needs no configuration. Weak sign-in policies and open sharing are the customer's to fix.

### Key terms
- **Guest operating system**: the OS running inside your virtual machine.
- **Managed service**: a service where the provider runs the underlying platform.
- **Firewall rule**: a rule that allows or blocks network access.
- **Service model**: IaaS, PaaS or SaaS, which sets where the line sits.

## Lesson 5: Compliance and where your data lives

Companies must follow laws and standards about data, such as GDPR in Europe, HIPAA for US health data and PCI DSS for card payments. The cloud does not remove these obligations. It changes how you prove you are meeting them.

### Key ideas
- **Compliance** means following a law, regulation or standard. Providers can be certified against many of them, but your own use of the service must also comply.
- A certified provider does not make your workload compliant. The provider's certification covers its part of the model.
- **Data residency** is where your data is stored physically. In Azure and AWS you choose the **region** when you create a resource, and for many services your data stays in that region unless you move it.
- Some laws restrict moving data between countries, so the region choice can be a legal decision, not only a performance one.
- Policy tools help you enforce rules: **Azure Policy** can deny or flag resources created outside approved regions, and **AWS Config** and service control policies do similar work in AWS.
- Records matter: keep who approved what, and where the evidence sits.

### In practice
- A compliance lead asks that data stay in the European Union. You pick an EU region such as West Europe when you create resources, and use Azure Policy to block other regions.
- List the locations a subscription can use, and pick from the approved ones:

```bash
az account list-locations --query "[].name" --output tsv
```

- Download the provider's current audit reports from the Service Trust Portal or AWS Artifact, and keep them with your own evidence.

### Common mistakes
- Saying "Azure is compliant, so we are compliant". Compliance covers both sides of the model.
- Creating resources in a default region without checking where the data will live.
- Forgetting that backups and replicas can sit in other regions.

### Key terms
- **Compliance**: meeting the rules of a law, regulation or standard.
- **Data residency**: the physical location where data is stored.
- **Azure Policy**: an Azure service that enforces rules on resources.
- **GDPR**: the European Union's data protection regulation.
