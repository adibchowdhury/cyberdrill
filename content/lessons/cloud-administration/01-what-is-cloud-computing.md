# Module 1: What Is Cloud Computing

"Move it to the cloud" is one of the most repeated phrases in IT, and one of the least explained. This module gives you plain definitions you can use in an interview or a meeting: what the cloud is, who manages what in each service model, how public, private and hybrid differ, why cloud pricing works the way it does, and how Microsoft Azure and Amazon Web Services (AWS) compare. Azure is the main example throughout, with the AWS equivalent named where it helps.

## Lesson 1: Cloud computing in plain terms

Every company that uses computers needs somewhere for its programs and files to run and be stored. For decades that meant buying servers and keeping them in a room at the office. Cloud computing is the other way to do it: you rent that computing power from a company that runs it at enormous scale, and you reach it over the internet. By the end of this lesson you should be able to explain what the cloud physically is, what makes something a cloud service rather than just a computer in someone else's building, and who is responsible for what.

### What companies did before the cloud

Start with the problem the cloud solves. Suppose an accounting firm wants a new application for its staff. The application has to run on a **server**, which is simply a computer whose job is to provide something to other computers. So the firm picks a model, gets a quote, has the purchase approved, waits for delivery, bolts it into a rack, connects power and network cables, installs an operating system and finally installs the application. Weeks can pass between "we need this" and "it works".

There is a second, less obvious problem. The firm has to guess how powerful the server should be before anyone has used the application. If it guesses too low, staff complain that everything is slow and the firm has to buy again. If it guesses too high, it has paid for a machine that sits mostly idle. Accountants are busiest at tax time, so a server big enough for the busiest month is far too big for the rest of the year.

Running your own equipment like this is called **on-premises**, often shortened to "on-prem". It is still common and often sensible. But it means paying up front, waiting, and carrying the risk of guessing wrong.

### What the cloud actually is

The word "cloud" makes it sound as if your files are floating somewhere. They are not. A cloud provider such as Microsoft or Amazon owns **data centres**: large, guarded buildings full of servers, storage and network equipment, with backup power and cooling. When you "put something in the cloud", it runs on physical machines in one of those buildings.

What makes this useful is a technique called **virtualisation**. Software on a powerful physical server divides it into several **virtual machines**, or VMs. Each VM behaves like a separate computer with its own operating system, memory and disk, even though it shares the hardware with others. When you ask the provider for a server, nobody walks over and unpacks a new one. Software finds a physical machine with room to spare and starts a VM on it, which is why it takes minutes instead of weeks.

Follow the request in the diagram. An administrator asks for a server through the provider's website, the provider creates a virtual machine on hardware it already owns, and users then connect to it over the network. While it runs, a meter records the usage.

{{visual:cloud-on-demand}}

### The five things that make it a cloud

Renting a computer in someone else's building is not new, so what is different here? The US standards body NIST wrote the definition most of the industry uses. It lists five characteristics, and they make more sense as parts of one story than as a list to memorise.

First, you help yourself. You create a server from a web page or a command whenever you like, without phoning a salesperson. NIST calls this **on-demand self-service**. Second, you reach what you created over the network using ordinary devices, such as a laptop or a phone, which is **broad network access**.

Third, the provider can offer this because many customers share its equipment. This is **resource pooling**. Your VM may run on the same physical server as another company's VM, with the virtualisation software keeping the two apart. You usually choose the region of the world your server runs in, but not the exact machine.

Fourth, you can grow and shrink. The accounting firm can run three servers at tax time and one in the summer, which is **rapid elasticity**. Finally, because everything is metered, you pay according to what you use, much like an electricity bill. That is **measured service**. Together, these remove the guess the firm had to make when it bought its own server: if it chooses badly, it can change its mind the same day.

### What the provider does and what stays with you

Moving to the cloud does not hand all the work to someone else. The provider looks after the buildings, the power, the physical servers and the software that creates VMs. You look after what you put on top: your data, who is allowed to sign in, and how your services are set up. This split is called the **shared responsibility model**.

An example shows why it matters. Say you create a VM and give its administrator account a weak password, and an attacker guesses it. The provider's data centre was never broken into and its part worked as designed. The mistake was in the part you control. The exact dividing line moves depending on the kind of service you use, which is the subject of the next lesson, but your data and your user accounts are always yours to protect.

The same goes for cost. The meter does not know whether you still need something. A test server that everyone has forgotten keeps adding to the bill until somebody deletes it.

### In practice

- A help desk lead asks for a server to test an application for two days. You create a VM in the provider's web portal, hand over the sign-in details, and delete the VM when the test ends. You pay for roughly two days instead of buying a machine.
- Administrators also work from the command line. Once you have signed in with `az login`, this Azure command lists the **subscriptions** you can use, which hold your Azure resources and are what the bill is worked out for:

```bash
az account list --output table
```

- AWS has its own tool. This command shows which account and identity you are signed in as, which is worth checking before you change anything:

```bash
aws sts get-caller-identity
```

### Common mistakes

- Thinking the cloud is not a real place. It is physical hardware in the provider's data centres, and you normally choose which region yours runs in.
- Assuming the provider handles all of the security. It protects the buildings and the platform; you protect your data, accounts and settings.
- Forgetting to delete test resources. They keep costing money whether or not anyone uses them.

### Key ideas

- Cloud computing is renting computing resources over the internet and paying for what you use.
- Virtualisation lets one physical server run many separate virtual machines, so a new server takes minutes to create.
- NIST's five characteristics are on-demand self-service, broad network access, resource pooling, rapid elasticity and measured service.
- The provider runs the buildings and hardware. You remain responsible for your data, your accounts and your settings.

### Key terms

- **On-premises**: running equipment that you own or manage at your own site.
- **Data centre**: a building designed to house servers, storage and network equipment.
- **Virtual machine (VM)**: a software-defined computer that shares physical hardware with others.
- **Resource pooling**: many customers sharing the same underlying hardware, kept separate by software.
- **Shared responsibility model**: the split of duties between the cloud provider and the customer.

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
