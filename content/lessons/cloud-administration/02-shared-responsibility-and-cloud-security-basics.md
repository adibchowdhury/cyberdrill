# Module 2: Shared Responsibility and Cloud Security Basics

The first security question in any cloud project is "who is responsible for what?". Providers such as Microsoft Azure and Amazon Web Services (AWS) secure a great deal, but never everything, and most cloud breaches come from the customer's side of the line: an open storage container, a weak password, a firewall rule left wide open. This module teaches the shared responsibility model, what each side secures, how the line moves between virtual machines, managed databases and SaaS, and how compliance and data location fit in. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: The shared responsibility model

Imagine you rent a flat. The landlord looks after the building: the roof, the lifts, the main door and the pipes in the walls. You look after what happens inside: whether you lock your own front door, who you give a key to, and whether you leave the oven on. If a burglar walks through an unlocked flat door, nobody blames the roof. Cloud security works the same way, and the arrangement has a name, the **shared responsibility model**. By the end of this lesson you should be able to say, for any security task in the cloud, whether it belongs to the provider or to you, and why that matters at work.

### Why security has to be split

When a company ran its own servers, it did everything. It guarded the server room, bought the hardware, patched the operating system, set up the network and decided who could sign in. If something went wrong, there was only one place to look.

In the cloud, the provider runs the data centres and the physical machines, and you cannot see or touch any of it. That is the whole point of the service: you stop doing the building work. But it also means the provider cannot do your work for you. It does not know which of your files are confidential, who in your company should be allowed to delete a database, or which web page you meant to publish and which one you did not. Only you know that. So the sensible arrangement is a split. The provider secures the platform it builds and runs, and you secure the way you use it.

### The two halves

Both big providers describe the split in a few words. Microsoft calls it the shared responsibility model. AWS states it as **security of the cloud**, which is the provider's job, and **security in the cloud**, which is the customer's job. The difference between "of" and "in" is worth remembering. Security *of* the cloud means the buildings, the hardware and the software that makes the cloud work. Security *in* the cloud means everything you put inside it and every setting you choose.

Take a company called Contoso that stores customer records in an Azure storage account. Microsoft makes sure that the storage service itself runs, that the disks in the data centre are protected and that one customer's data cannot leak into another's. Contoso decides who may read those records, whether the storage account accepts connections from anywhere on the internet, and whether anyone remembers to switch off an old test account. Look at the diagram in this lesson and follow the layers from the bottom up. The lowest layers, the building and the hardware, belong to the provider. The top layers, your data and your accounts, belong to you. The middle layers are where it depends on the kind of service, which the next lessons explain.

{{visual:shared-responsibility-map}}

### What it looks like when the line is crossed

The model is not a legal formality. It tells you where to look when something goes wrong. Suppose a news story reports that customer files from a company were found on the open internet. The cause is almost never that the provider's data centre was hacked. The usual cause is that someone created a storage container, set it to allow public access, and put private files in it. The provider's part worked exactly as designed. The mistake was in the customer's part, a setting.

For that reason, a useful habit is to ask the same two questions about every new cloud service you use. First, what does the provider handle for me here? Second, what is left that I must configure, monitor or protect? The answer to the second question is your checklist for that service. Providers publish the answer for each service, usually on a page about security or responsibilities, and you should read it before you build, not after an audit asks.

### Checking a setting on your side

Some of the customer's duties can be checked with a command, and doing so is a good way to make the model concrete. In Azure, a storage account has a property that says whether its containers may ever be made public. This command asks Azure for that one property:

```bash
az storage account show --name stdemo001 --resource-group rg-demo --query allowBlobPublicAccess
```

The `az storage account show` part reads the storage account called `stdemo001` in the resource group `rg-demo`, and `--query allowBlobPublicAccess` tells the CLI to print only that one field rather than the whole record. The answer is `true` or `false`. A `false` means containers on that account can never be made public. A `true` means that somebody with the right permissions could make a container public on that account (a container is still private until someone changes its own access level). New accounts created with the current Azure CLI default to `false`, but older accounts and accounts created with other tools can differ, which is why you check. Whether that is acceptable is your decision, not Microsoft's, and that is the model in a single command.

### In practice

- A customer asks whether Microsoft will notice if their storage container is public. Microsoft secures the storage service, but making the container public was the customer's setting, so it is the customer's job to find and fix it.
- Before a design review, you list the services in the design and, for each one, write down what the provider handles and what you must configure. The second column becomes the security tasks.
- On Azure, the check shown above tells you whether a storage account allows public access to its blobs (the files held in containers).
- AWS has the matching check for an S3 bucket's public access block, which is the setting that stops a bucket from being made public:

```bash
aws s3api get-public-access-block --bucket my-demo-bucket
```

The output lists four switches, such as `BlockPublicAcls` and `RestrictPublicBuckets`. Values of `true` mean public access is blocked. An error saying no configuration exists means nobody has set it up, which is itself a finding.

### Common mistakes

- Assuming that moving to the cloud moves all security duties to the provider.
- Never reading the provider's documentation on who owns what for each service.
- Treating the shared responsibility model as a one-off diagram instead of a checklist to apply to every new service.

### Key ideas

- The provider is responsible for the cloud itself: buildings, power, physical hardware and network, and the virtualisation layer.
- The customer is responsible for what they run in the cloud: their data, accounts, access settings and configuration.
- The split is not fixed. It moves depending on the service model (IaaS, PaaS or SaaS).
- "The provider is secure" and "my workload is secure" are different statements. A secure platform can still host an insecure configuration.

### Key terms

- **Shared responsibility model**: the split of security duties between provider and customer.
- **Security of the cloud**: the provider's duties for the platform and facilities.
- **Security in the cloud**: the customer's duties for their data and configuration.
- **Configuration**: the settings you choose, which are your responsibility.

## Lesson 2: What the provider secures

When you rent space in a cloud, there is a layer you can never inspect. You cannot walk into the data centre, look at the locks, or check how a failed disk is destroyed. This lesson explains what the provider is responsible for, how you can still trust it without seeing it, and where the provider's duty stops and yours begins. By the end you should be able to answer a manager who asks "is the data centre secure?" with evidence instead of a guess.

### The layers the provider owns

Start at the bottom, with the physical world. A cloud region is made of data centres, which are buildings built for the job. The provider controls who can enter, with guards, cameras, badge checks and areas that only specific staff can reach. It provides fire protection, backup power and cooling, because a room of servers that overheats or loses power takes your services down with it.

Above the building is the hardware: the physical servers, the storage devices and the network cabling, switches and routers that join them inside a data centre and between data centres. The provider buys, installs, repairs and replaces all of it. It also decides what happens to old drives. A drive that held customer data cannot just be thrown away, so providers describe how they wipe or physically destroy retired media.

On top of the hardware runs the **hypervisor**. This is the software that divides one physical server into many virtual machines and, importantly for security, keeps them apart. Your virtual machine may share a physical server with another company's. The hypervisor is what stops either from seeing the other's memory or disk. You never touch it, and a flaw in it would be the provider's to fix.

### Managed services and the part of them that is the provider's

Many cloud services are more than a virtual machine. Azure SQL Database, Azure App Service and Amazon S3 are called **managed services**, meaning the provider runs the software as well as the machines. For these, the provider's duties reach higher up. It installs updates for the database engine, keeps the service running, and often replaces failed parts without you noticing. This is a large part of why people choose managed services: the patching and the plumbing become somebody else's job.

The managed part has limits. The provider runs the service engine, but it does not decide who is allowed to use your database, and it does not choose your settings. The next lessons look at where exactly the line sits for each kind of service.

### How you trust what you cannot see

If you cannot inspect the data centre, how do you know it is safe? The answer is independent evidence. Outside auditors examine the provider's controls and publish reports. The most common are certifications against **ISO/IEC 27001**, an international standard for managing information security, and **SOC 2** reports, which describe how a company's controls for things like security and availability were tested over a period of time.

You do not have to hunt for these. Microsoft publishes its reports in the **Service Trust Portal**, a website where you sign in and download audit reports for Azure and Microsoft 365. AWS provides **AWS Artifact**, a portal inside the AWS console that gives you compliance reports and lets you accept agreements. When a customer, auditor or colleague asks whether the provider is certified for something, you open the portal and read the report, instead of repeating what you remember.

Two cautions apply. Reports cover a period of time, so an old report may not describe today. And a report about the provider says nothing about you. It shows that the provider's side is controlled, not that your configuration is sound.

### Where the provider's work meets yours

A concrete example makes the boundary clear. Imagine Contoso runs a Windows virtual machine in Azure. The provider patches the host, which is the physical server underneath. When Microsoft updates the host, that is its duty, and it usually happens without you doing anything. The operating system inside the VM, however, is yours. Microsoft will not install Windows updates into your VM because to Microsoft that machine is a customer's private computer. If it is not patched, it stays vulnerable, however carefully the data centre is run.

The same split holds for outages. If a data centre loses power, restoring it is the provider's work. But whether your application survives that outage depends on how you designed it, for example whether you placed copies in more than one location. A later module covers regions and availability zones for exactly that reason.

### In practice

- A manager asks whether the data centre is physically secure. You do not answer from memory. You open Microsoft's Service Trust Portal (for Azure and Microsoft 365) or AWS Artifact (for AWS) and download the current audit reports. Keep them with your own records.
- When Microsoft or AWS patches the host underneath your virtual machine, that is the provider's duty. Your duty starts at the guest operating system.
- If a customer asks where in the report to look, search for the control family that matches the question. Physical security, for example, has its own section in an ISO/IEC 27001 or SOC 2 report.

### Common mistakes

- Trying to apply on-premises thinking, such as visiting the data centre. Use audit reports and certifications instead.
- Assuming the provider will protect you from your own misconfiguration. It secures the platform, not your choices on it.
- Quoting an old audit report. Reports are issued for a period, so check the date.

### Key ideas

- The provider secures the physical data centres, the hardware, the physical network and the hypervisor.
- For managed services, it also runs and patches the service software.
- You verify this with independent audit reports, not with visits.
- A provider's certification describes the provider's side only.

### Key terms

- **Hypervisor**: software that runs virtual machines and keeps customers separate.
- **Managed service**: a service where the provider runs the underlying platform.
- **Service Trust Portal**: Microsoft's site for audit and compliance reports.
- **AWS Artifact**: AWS's portal for compliance reports and agreements.
- **Audit report**: an independent assessment of a provider's controls.

## Lesson 3: What you always secure

Whatever service you choose, and however much the provider manages for you, some security work never moves away from you. These are the tasks people forget, because the cloud feels like someone else's computer. They are also the tasks behind most real incidents. This lesson teaches the duties that always stay with the customer, how to start on each one, and why identity comes first. By the end you should be able to list them for any service and apply a lock to protect an important resource group.

### The three duties that never move

Microsoft's shared responsibility page lists the things you always keep, whatever the service model: your **data**, the **endpoints** (devices) that reach the cloud, your **accounts**, and **access management**, meaning the controls that decide who may do what. This lesson treats the last two together as identities. It helps to look at each as a question.

Data first. What do you store, who is allowed to see it, and can you recover it if it is lost? The provider will usually encrypt your data on its disks without being asked. Azure Storage, for example, encrypts everything it stores at rest by default. But encryption protects against someone stealing a disk. It does not stop a person who has permission from reading the data, because the service decrypts it for them. Deciding who gets permission is yours. So is deciding what the data is worth: a list of public product names and a file of customer bank details deserve very different treatment.

Next, devices. People reach the cloud from laptops, phones and servers. If an administrator's laptop is infected and signed in to the Azure portal, the attacker is inside, whatever the data centre looks like. Keeping those devices patched and managed is your job, since the provider cannot see them.

Finally, accounts and identities. An **identity** is the account a person or program uses to sign in. In Azure, identities live in Microsoft Entra ID, and what each one may do is set through role-based access control (RBAC). In AWS, the matching service is IAM. Stolen or guessed credentials are one of the most common ways attackers enter a cloud environment, so protecting identities usually comes first.

### Protecting identities in practice

Two habits go a long way. The first is **multi-factor authentication (MFA)**, which asks for a second proof of identity, such as a code from a phone app, in addition to the password. A stolen password alone then no longer opens the account. The second is **least privilege**, which means giving each person and each program only the access needed for the job and nothing more. Someone who only reads reports does not need to be able to delete databases. If their account is stolen, the damage is limited to what that account could do.

You can see who has access to something with a command. In Azure, this lists the role assignments on a resource group, which is a container that holds related resources:

```bash
az role assignment list --resource-group rg-demo --output table
```

Each row shows a person, group or program, the role they hold and the level at which it applies. When you read the list, look for people who have left the company, accounts that are not named after a real person, and anyone with a broader role than their work needs.

### Configuration: the settings that are yours

Beyond data, devices and identities, the way you set up each service is also yours. That covers network rules that decide what can connect, whether a resource is reachable from the public internet, whether logging is switched on so you can investigate later, and whether backups exist. The provider can give you the switches. It does not choose their position.

Backups deserve a special mention. A provider makes its own platform resilient, but it does not know which of your files you cannot lose. If someone deletes a database by accident, the provider will usually treat that as a valid instruction from the owner.

### Guarding against accidents with a resource lock

Some mistakes are not attacks but slips: a tired administrator deleting the wrong resource group. Azure offers a simple protection for this called a **resource lock**. A lock is a setting placed on a subscription, a resource group or a single resource. A **CanNotDelete** lock lets authorised people read and change the resource but blocks deleting it. A **ReadOnly** lock blocks changes as well, which can break things that need to write, so it is used with more care.

This command places a CanNotDelete lock on a resource group:

```bash
az lock create --name lock-rg-data --lock-type CanNotDelete --resource-group rg-data
```

The `--name` is a label for the lock, `--lock-type` chooses the kind, and `--resource-group` says what it protects. Resources inside the group inherit the lock. The lock does not hide the data or limit who can read it, so it is protection against accidents and not a replacement for access control. A person with enough rights can remove it, such as an Owner or a User Access Administrator, but that takes a deliberate extra step, which is exactly the pause you want before something is destroyed. Locks also only cover management operations, the ones sent to Azure Resource Manager. They do not stop someone with data access from deleting or changing the data inside a storage account, so a lock is not a backup either.

### In practice

- A new administrator account should have MFA before it gets any role. Check the roles currently assigned on a resource group:

```bash
az role assignment list --resource-group rg-demo --output table
```

- The AWS equivalent lists the users in an account, so you can look for accounts that should not exist:

```bash
aws iam list-users --output table
```

- Before an audit, place a CanNotDelete lock on the resource group that holds production data, then list the locks to prove it is in place:

```bash
az lock list --resource-group rg-data --output table
```

- Backups are also yours. A provider keeps its platform running, but it does not know which of your files matter.

### Common mistakes

- Giving every administrator the highest role "to save time".
- Leaving accounts of former staff active.
- Believing default encryption removes the need for access control. Encryption does not stop a user who has permission.
- Treating a lock as security against attackers. It only guards against accidental deletion.

### Key ideas

- Data, devices and identities are the customer's in every service model.
- Configuration, including network rules, logging and backups, is also yours.
- Protect identities first: use MFA and least privilege, and remove accounts that are not needed.
- A CanNotDelete lock protects an important resource group from accidental deletion.

### Key terms

- **Identity**: the account a person or service uses to sign in.
- **MFA**: multi-factor authentication, a second proof of identity beyond a password.
- **RBAC**: role-based access control, permissions granted through roles.
- **Least privilege**: only the access needed for the job.
- **Resource lock**: an Azure setting that blocks deleting, or changing, a resource.

## Lesson 4: Responsibility by service model

The line between provider and customer is not in the same place for every service. If you rent a virtual machine, you carry far more of the work than if you use a hosted email service. Knowing where the line sits for each model is how you avoid two opposite mistakes: doing work the provider already does, and skipping work that only you can do. By the end of this lesson you should be able to take any Azure service and say who patches it, who controls access to it and who protects its data.

### Three models, one stack

Think of any computer service as a stack of layers. At the bottom is the physical hardware. Above it sit the virtualisation software, then an operating system, then a runtime or database engine, then the application, and finally the data and the people using it. The three cloud service models differ in how high the provider's responsibility reaches up this stack.

With **Infrastructure as a Service (IaaS)**, such as an Azure virtual machine, the provider owns the layers up to and including the hypervisor. You get an empty computer. You choose and patch the operating system, install the software, open or close the network ports, and manage the accounts and data.

With **Platform as a Service (PaaS)**, such as Azure SQL Database, the provider also runs the operating system and the database engine. You never log in to the underlying machine. You bring your data, decide who may connect and set the network rules.

With **Software as a Service (SaaS)**, such as Microsoft 365 email, the provider runs the entire application. You manage the people who use it, how they sign in, what they may share, and the information inside.

On-premises sits at the other end, where you own every layer from the building upwards. The more the provider takes on, the less you carry, but the number never reaches zero.

### One company, three examples

Follow Contoso through three services and watch the duties move.

First, a Windows virtual machine hosting an old finance program. Microsoft secures the data centre, the host and the hypervisor. Contoso must install Windows updates, keep antivirus current, decide which inbound ports the network allows, and control who may log in. If nobody patches the VM, nobody else will.

Second, an Azure SQL Database holding customer orders. Microsoft patches the database engine and the operating system underneath it. Contoso cannot and need not do that. What Contoso does decide is who may connect, which network addresses are allowed through the database firewall, which accounts hold which permissions, and what data goes into the database. New Azure SQL databases are also encrypted at rest by default, but again encryption does not control who is allowed to read.

Third, Microsoft 365 for staff email. Microsoft runs the mail servers and the application. Contoso controls the user accounts, whether MFA is required, what sharing settings allow people to send files outside, and the information in the mailboxes.

Notice the pattern in the three examples. As you go from virtual machine to database to email, the list of tasks the customer carries gets shorter, but data and identities appear on every list, as the previous lesson taught. Devices stay with you too. In SaaS Microsoft's responsibility matrix marks them as shared, because Microsoft can offer some device management while you remain responsible for protecting the endpoints.

### Reading the database firewall

The second example has a duty you can inspect with a command. Azure SQL has a firewall that decides which network addresses may connect to the server. This command lists its rules:

```bash
az sql server firewall-rule list --resource-group rg-demo --server sql-demo-001 --output table
```

Each rule has a name and a start and end IP address, the range it allows. A rule from `0.0.0.0` to `255.255.255.255` allows the entire internet, which almost never matches a real need. There is one special rule to know. Azure uses a rule from `0.0.0.0` to `0.0.0.0`, named `AllowAllWindowsAzureIps` when the portal creates it, to mean "allow Azure services and resources to access this server". New servers created in the portal have this setting off. It is not the same as the whole internet, but Microsoft warns that it admits any Azure resource, including ones in other customers' subscriptions, so it deserves a deliberate decision. Even then, a client that gets past the firewall still has to sign in with valid credentials.

### Writing the responsibility line down

Auditors like a document more than a conversation. A simple table can list each task and mark the owner. For the SQL server it might look like this:

| Task | Owner |
| --- | --- |
| Data centre security and host hardware | Microsoft |
| Patching the database engine and operating system | Microsoft |
| Deciding who may connect, and firewall rules | Contoso |
| Database accounts and permissions | Contoso |
| What data is stored, and its classification | Contoso |
| Backups the business needs and tests that restoring works | Contoso, using the service's backup features |

Writing the table forces you to think through each layer, and it is the form of answer that auditors can check, because each row can be tested against a setting or a document. If a row says Contoso owns the firewall rules, the auditor can open the server and look at them. Always confirm the exact split in Microsoft's documentation for the specific service, because services within the same model can differ.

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
- Assuming that every PaaS service divides the work in the same way. Read the documentation for each one.

### Key ideas

- IaaS: the provider secures up to the hypervisor. You secure the guest OS, software, network rules, accounts and data.
- PaaS: the provider also secures the OS and the platform software. You secure access, network rules and data.
- SaaS: the provider secures the application. You manage users, sign-in policies, sharing and information.
- Data and identities stay with you in all models, and so does protecting the devices people use.

### Key terms

- **Guest operating system**: the OS running inside your virtual machine.
- **Managed service**: a service where the provider runs the underlying platform.
- **Firewall rule**: a rule that allows or blocks network access.
- **Service model**: IaaS, PaaS or SaaS, which sets where the line sits.

## Lesson 5: Compliance and where your data lives

A business does not only have to be secure. It also has to follow laws and standards that say how data may be handled, and it has to prove that it does. Moving to the cloud does not remove those obligations. It changes what you have to prove and where the evidence comes from. This lesson explains what compliance means, why a provider's certificates are not enough, and why the place where your data is stored can be a legal matter. By the end you should be able to choose a region with compliance in mind and gather the evidence for an audit.

### What compliance means

**Compliance** means following a rule that someone else wrote and can check. The rules come from several places. Laws apply to everybody in a region, such as the **GDPR**, the European Union's data protection regulation, or HIPAA, which covers US health information. Industry standards bind companies that choose a line of business, such as PCI DSS, which applies to businesses that handle payment card data. And customers sometimes impose their own rules in contracts.

Each of these rules asks for outcomes: personal data is protected, access is limited, a breach is reported in a set time. None of them cares whether your servers are in a cupboard or in a cloud. What changes is how you show that the outcome is met. When you run your own servers, you show your own locks and logs. In the cloud, part of the evidence comes from the provider.

### Why the provider's certificate is not enough

Providers hold a long list of certifications and publish audit reports, which the previous lesson showed how to find. It is tempting to say "Azure is certified for this standard, so we are covered". That sentence is wrong, and it is a mistake auditors look for.

Remember the shared responsibility model. The certification covers the provider's side: its data centres, its platform and its procedures. The customer's side, your configuration, accounts and data handling, is not covered by the provider's certificate, because the provider does not control it. A company can run on a fully certified platform and still break a rule by leaving a storage container public. Compliance therefore needs both halves: the provider's reports show that the platform is controlled, and your own settings, policies and records show that your use of it is controlled.

### Where your data physically lives

Data does not live in an abstract place. It is stored on disks in a particular data centre in a particular country. When you create most resources in Azure or AWS you choose a **region**, a geographic area that contains the provider's data centres, such as West Europe or UK South. For many services, the data you store stays in the region you chose, unless you move it or switch on a feature that copies it elsewhere. The place where data is stored is called **data residency**.

This matters because some laws limit where certain data may go. A company handling personal data of people in the European Union may need to keep it in the EU or only move it under specific legal safeguards. A government contract may require data to stay within a country. For these companies the region is a legal decision, not just a question of speed or price.

Keep in mind that copies exist. Backups, replicas and disaster recovery settings can store data in a second region. Some services offer geo-redundant storage, which copies data to a paired region for protection. That is good for resilience and can be a surprise for residency, so check where the copies go.

### Turning the rule into something enforced

Writing "use only EU regions" in a document does not stop a colleague from creating a resource in another region. Policy tools do. **Azure Policy** lets you define rules that Azure checks whenever a resource is created or changed. There is a built-in policy called "Allowed locations" that denies creating resources outside regions you list. AWS offers similar controls through service control policies in AWS Organizations, and AWS Config can report resources that break a rule.

To see which regions your subscription can use, you can list them:

```bash
az account list-locations --query "[].name" --output tsv
```

The `--query "[].name"` part asks for just the short name of each location, such as `westeurope` or `uksouth`, and `--output tsv` prints them one per line, so they are easy to copy or compare. The list is long, since it covers the regions available to your subscription, so you choose the approved ones and then write them into a policy.

### Keeping evidence

An audit asks not only whether you follow the rule but whether you can show it. Keep the provider's current audit reports. Keep the settings and policies that prove your side: the policy assignment that restricts regions, the lock on the production resource group, the list of who holds which role. And keep a record of decisions, such as who approved a region choice and why. Evidence kept as you go is much cheaper than evidence reconstructed the week before an audit.

The tasks the customer always keeps, which the earlier lessons covered, make a handy final checklist: protect the data, control the identities, manage the devices, and set the configuration. If the audit asks which of your duties remain with you after the move to the cloud, that list is the answer.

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
- Writing a rule in a document but not enforcing it with policy.

### Key ideas

- Compliance means following laws and standards, and being able to prove it.
- A provider's certification covers only the provider's side of the model.
- Data residency is where data is stored, and the region you choose sets it for most services.
- Copies such as backups and replicas can leave the region, so check them.
- Policies enforce rules, and kept evidence proves them.

### Key terms

- **Compliance**: meeting the rules of a law, regulation or standard.
- **Data residency**: the physical location where data is stored.
- **Azure Policy**: an Azure service that enforces rules on resources.
- **GDPR**: the European Union's data protection regulation.
- **Region**: a geographic area containing the provider's data centres.
