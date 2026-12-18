# Module 1: What Is Cloud Computing

"Move it to the cloud" is one of the most repeated phrases in IT, and one of the least explained. This module gives you plain definitions you can use in an interview or a meeting: what the cloud is, who manages what in each service model, how public, private and hybrid differ, why cloud pricing works the way it does, and how Microsoft Azure and Amazon Web Services (AWS) compare. Azure is the main example throughout, with the AWS equivalent named where it helps.

## Lesson 1: Cloud computing in plain terms

Cloud computing means renting computing resources, such as servers, storage, databases and networking, over the internet from a provider, and paying for what you use instead of buying and running the hardware yourself. NIST (the US standards body) defines it by five essential characteristics, and these are the ones exam questions and interviewers repeat.

{{visual:cloud-on-demand}}

### Key ideas
- **On-demand self-service**: you create resources yourself, in minutes, through a web portal, a command line or an API. You do not raise a purchase order and wait weeks for a server.
- **Broad network access**: resources are reached over the network from laptops, phones and other services.
- **Resource pooling**: the provider serves many customers from shared hardware, keeping each customer's data and workloads separate.
- **Rapid elasticity**: capacity can grow and shrink quickly to match demand.
- **Measured service**: usage is metered, so you are billed for what you consume.
- The provider runs the **data centres**: buildings, power, cooling, physical security, hardware and the virtualisation layer. You run what you build on top.

### In practice
- A help desk lead asks for a test server. On-premises that is a purchase, racking and weeks of waiting. In the cloud you create a virtual machine in a few minutes and delete it when the test ends.
- Azure's command-line tool shows the idea. This lists the subscriptions your account can use:

```bash
az account list --output table
```

- AWS has the same kind of tool. This shows which identity the CLI is using:

```bash
aws sts get-caller-identity
```

- Both providers meter usage, so a resource left running keeps costing money until you delete it.

### Common mistakes
- Thinking "the cloud" is a place or a single product. It is someone else's data centres, reached over the network and billed by use.
- Assuming the provider handles everything. Cloud security and operations are a **shared responsibility**: the provider secures the facility and platform, and you secure your data, accounts and configuration.
- Forgetting to delete test resources and being surprised by the bill.

### Key terms
- **Cloud computing**: renting computing resources over the internet, billed by use.
- **On-demand self-service**: creating resources yourself without contacting the provider.
- **Resource pooling**: many customers sharing the same underlying hardware.
- **Shared responsibility**: the split of security duties between provider and customer.

## Lesson 2: IaaS, PaaS and SaaS

Cloud services come in three main models, defined by how much of the stack the provider manages for you. The more the provider manages, the less control and the less work you have.

### Key ideas
- **Infrastructure as a Service (IaaS)**: the provider gives you virtual machines, storage and networks. You manage the operating system, patches, software and data. Examples: Azure Virtual Machines, Amazon EC2.
- **Platform as a Service (PaaS)**: the provider also manages the operating system and runtime. You deploy your code or data. Examples: Azure App Service, Azure SQL Database, AWS Elastic Beanstalk, Amazon RDS.
- **Software as a Service (SaaS)**: you use a finished application and manage only your users and settings. Examples: Microsoft 365, Salesforce, Gmail.
- A quick test: if you must patch the operating system, it is IaaS. If you only upload code or data, it is PaaS. If you just sign in and use it, it is SaaS.
- A traditional on-premises server is the baseline: you manage everything from the hardware up.

### In practice
- A company runs a file server on Windows Server. In IaaS you would run a Windows Server VM in Azure and keep patching it. In SaaS you would move the files to SharePoint Online and manage only permissions.
- You can see the difference when you create resources. A VM asks for an OS image and size, and an App Service asks for a runtime such as .NET or Node.js:

```bash
az vm create --resource-group rg-demo --name vm-demo --image Ubuntu2204 --admin-username azureuser --generate-ssh-keys
az webapp create --resource-group rg-demo --plan plan-demo --name my-unique-app-name --runtime "NODE:20-lts"
```

- Exact image and runtime names change over time, so check `az vm image list` and `az webapp list-runtimes` for current values.

### Common mistakes
- Treating the three models as a ranking. None is better; each fits different needs. Choose by how much control the workload needs.
- Assuming SaaS means no responsibility. You still manage who has access and what data is stored.
- Calling any hosted software "PaaS". PaaS is a platform for running your own code or data.

### Key terms
- **IaaS**: the provider manages hardware and virtualisation; you manage the OS and above.
- **PaaS**: the provider also manages the OS and runtime; you manage your application and data.
- **SaaS**: the provider manages the whole application.
- **Virtual machine (VM)**: a software-defined computer running on shared hardware.

## Lesson 3: Public, private and hybrid cloud

Where the cloud runs and who can use it gives three deployment models. Most real organisations end up with a mix.

### Key ideas
- **Public cloud**: services run in a provider's data centres and are open to any customer who signs up. Azure, AWS and Google Cloud are public clouds.
- **Private cloud**: cloud-style infrastructure used by one organisation only, in its own data centre or hosted for it. It gives self-service and pooling, but you pay for and run the hardware.
- **Hybrid cloud**: a connected mix of on-premises and public cloud, for example keeping a database on-site while the web front end runs in Azure.
- **Multi-cloud** means using more than one public provider, such as Azure and AWS together.
- Reasons for hybrid include data that must stay in a country or building, existing hardware investments, and moving to the cloud in stages.
- Hybrid needs a connection between the sites, such as a VPN or a dedicated link (Azure ExpressRoute, AWS Direct Connect). Later modules cover these.

### In practice
- A small firm keeps its Active Directory domain controllers on-premises and runs a new web app in Azure. Staff sign in to both with the same accounts. That is a hybrid setup.
- Microsoft's Azure Local (formerly Azure Stack HCI) and AWS Outposts bring cloud-style services into your own data centre. Product names change, so confirm current names in the vendor documentation.

### Common mistakes
- Believing a private cloud is just virtualisation. Without self-service, pooling and metering it is only a virtualised data centre.
- Assuming public cloud is automatically less secure. Providers invest heavily in security; most breaches come from misconfiguration on the customer side.
- Ignoring the network link in a hybrid design, then discovering latency or bandwidth problems later.

### Key terms
- **Public cloud**: shared provider infrastructure open to any customer.
- **Private cloud**: cloud-style infrastructure dedicated to one organisation.
- **Hybrid cloud**: on-premises and public cloud used together.
- **Multi-cloud**: using several public cloud providers.

## Lesson 4: Elasticity, scale and pay-as-you-go

Cloud economics differ from buying hardware. Instead of a large upfront purchase sized for your busiest day, you pay as you go and adjust capacity to match demand.

### Key ideas
- **Capital expenditure (CapEx)** is money spent up front on assets such as servers. **Operating expenditure (OpEx)** is ongoing spending on services. Cloud shifts spending from CapEx towards OpEx.
- **Scalability** is the ability to handle more load. **Vertical scaling** (scale up) gives one machine more CPU or memory. **Horizontal scaling** (scale out) adds more machines.
- **Elasticity** is scaling automatically, out when demand rises and back in when it falls, so you stop paying for idle capacity.
- **Pay-as-you-go** bills by usage, often per second or per hour for compute, and per gigabyte for storage.
- **Availability** comes from running across separate locations. Azure uses regions and availability zones, and AWS uses regions and availability zones. Later modules cover them.
- Savings are not automatic. Oversized or forgotten resources cost money, so cost management is part of the job.

### In practice
- A shop expects traffic to jump ten times on a sale day. On-premises it would buy servers for that peak and leave them idle most of the year. In the cloud it adds instances for the sale and removes them afterwards.
- Resize a VM (scale up) in Azure:

```bash
az vm resize --resource-group rg-demo --name vm-demo --size Standard_D2s_v5
```

- Stop paying for compute on a VM you no longer need. In Azure, a VM that is only shut down from inside the OS is still billed for compute. Deallocate it instead:

```bash
az vm deallocate --resource-group rg-demo --name vm-demo
```

### Common mistakes
- Thinking cloud is always cheaper. A steady workload running around the clock can cost more than owned hardware.
- Confusing scalability with elasticity. Scalability is the ability to grow; elasticity is growing and shrinking automatically.
- Stopping a VM from within its operating system and assuming billing stops.

### Key terms
- **CapEx / OpEx**: upfront asset spending versus ongoing service spending.
- **Scale up / scale out**: bigger machine versus more machines.
- **Elasticity**: automatic scaling in both directions.
- **Pay-as-you-go**: billing by actual usage.

## Lesson 5: How Azure and AWS compare

Azure and AWS are the two largest public clouds, and Google Cloud is the third. The ideas carry across all of them, and only the names and portals differ. Learn the concepts once and the second provider is mostly a vocabulary exercise.

### Key ideas
- Both organise physical locations into **regions** (a geographic area) containing **availability zones** (separate data centres within a region).
- Azure groups resources into **resource groups** inside a **subscription**. AWS uses **accounts**, and resources are tagged or grouped with other tools.
- Equivalent services:
  - Virtual machines: Azure Virtual Machines / Amazon EC2
  - Object storage: Azure Blob Storage / Amazon S3
  - Virtual network: Azure Virtual Network / Amazon VPC
  - Identity: Microsoft Entra ID with Azure RBAC / AWS IAM
  - Monitoring: Azure Monitor / Amazon CloudWatch
  - Infrastructure as code: Bicep and ARM templates / AWS CloudFormation
- Azure integrates closely with Windows Server, Active Directory and Microsoft 365, which is why it is a natural next step for Windows administrators.
- Employer demand differs by region and industry, so many job listings name one provider. Entry-level certifications cover both: Microsoft Azure Fundamentals (AZ-900) and AWS Certified Cloud Practitioner.

### In practice
- List the Azure regions available to your subscription:

```bash
az account list-locations --query "[].name" --output tsv
```

- List the AWS regions:

```bash
aws ec2 describe-regions --query "Regions[].RegionName" --output text
```

- When you read an unfamiliar service name, look for its counterpart: "Blob container" in Azure means roughly "S3 bucket" in AWS.

### Common mistakes
- Assuming a service with the same purpose behaves identically. Limits, defaults and pricing differ, so always read the provider's documentation.
- Choosing a provider by brand rather than by what the workload and the team's skills need.
- Studying only one portal's menus. Portals change often, while concepts and command-line tools change slowly.

### Key terms
- **Region**: a geographic area with one or more data centres.
- **Availability zone**: a separate data centre inside a region.
- **Subscription**: Azure's billing and access boundary.
- **Resource group**: an Azure container for related resources.
