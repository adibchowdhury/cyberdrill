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

The previous lesson said that the provider runs the buildings and the hardware while you look after what you put on top. How much sits on top varies a lot between services, and it decides how much work you have, how much control you get and where things can go wrong. The industry sorts cloud services into three service models, IaaS, PaaS and SaaS, according to how much the provider manages. By the end of this lesson you should be able to place any service in one of the three, say what you are responsible for in each, and choose between them for a real workload.

### The layers of a running application

Every application that runs for users sits on a stack of layers. At the bottom is the physical hardware, then the virtualisation software that divides it into virtual machines. Above that is the **operating system**, such as Windows Server or Ubuntu, then a **runtime**, which is the software an application needs in order to run, such as .NET or Node.js. On top sits the application itself, and it works with your data and is used by your users.

Someone has to look after each of those layers. They need power and cooling, firmware updates, security patches for the operating system, upgrades of the runtime, backups of the data, and decisions about who may sign in. When a company runs its own server on-premises, its own staff do all of it, from the hardware up. The three service models are three different agreements about where the provider's work stops and yours begins. Hold on to the picture of the stack, because the rest of the lesson is only about where you draw the line across it.

### Infrastructure as a Service

With **Infrastructure as a Service (IaaS)**, the provider supplies the lowest layers: the hardware, the virtualisation, the storage and the network. You receive something that behaves like a bare computer, most often a virtual machine, and you manage everything from the operating system upwards. Azure Virtual Machines and Amazon EC2 are the standard examples.

Consider an accounting firm called Northwind Accounting that runs a Windows file server and a small tax-preparation application. If it moves them to IaaS, it creates a Windows Server VM in Azure. Azure keeps the physical host healthy, but the VM is yours: you install Windows updates, configure the firewall, create the shares, install the application and take care of backups. If a patch is missed and the VM is compromised, the fault is yours.

IaaS is the closest cloud equivalent of owning a server, which is why it suits "lift and shift", where an existing application is moved to the cloud with as few changes as possible. It also suits software that needs a specific operating system version or low-level access that managed services do not offer. The price of that control is ongoing work: patching, monitoring and securing every VM you create.

### Platform as a Service

With **Platform as a Service (PaaS)**, the provider also takes over the operating system and the runtime. You bring only your application code and your data. Azure App Service runs web applications, Azure SQL Database provides a database, and on AWS the equivalents are Elastic Beanstalk and Amazon RDS. You never sign in to the operating system and you never install its patches, because the provider does that for you.

Suppose Northwind's developers have written a client portal in Node.js. On PaaS they create an App Service, upload the code and choose a Node.js version. Azure supplies the machine, patches the operating system underneath, replaces failed hardware and can add more capacity when traffic grows. The developers spend their time on the portal instead of on servers.

The trade is flexibility. You can only use the runtimes and settings the platform offers, and you cannot install arbitrary software on the machine beneath it. For most ordinary web applications and databases that limit does not matter, and the saved effort is large. When an application needs something the platform does not provide, the answer is to step back to IaaS.

### Software as a Service

With **Software as a Service (SaaS)**, the provider runs the entire application and you simply use it. Microsoft 365, Gmail and Salesforce are examples. There is nothing to install on a server and nothing to patch. You sign in, and your work is to manage the people and the settings: who has an account, what they may open, how long data is kept and whether sign-in requires a second factor.

If Northwind moved its shared files to SharePoint Online, which is part of Microsoft 365, it would no longer run a file server at all. An administrator would create sites and decide which staff may read or edit each one. Microsoft does everything underneath. This is the least work for the customer and also the least control: you get the features the vendor built and can only change what its settings allow.

### Choosing between the three

The models line up as a spectrum, and the table shows who manages each layer.

| Layer | On-premises | IaaS | PaaS | SaaS |
| --- | --- | --- | --- | --- |
| Data, users and settings | You | You | You | You |
| Application | You | You | You | Provider |
| Runtime | You | You | Provider | Provider |
| Operating system | You | You | Provider | Provider |
| Virtualisation, servers, storage, network | You | Provider | Provider | Provider |

Notice the top row: whatever the model, the data and the decisions about who has access stay with you. That is the shared responsibility model from lesson 1 in a more detailed form.

A practical test is to ask what you would have to do about a security patch for the operating system. If you must install it, you are using IaaS. If the provider does it silently and you only deploy your own code or data, it is PaaS. If you only sign in, it is SaaS. Then choose by need. Pick SaaS when a finished product already does the job, PaaS when you are running your own code and have no reason to manage servers, and IaaS when you need control that the others will not give you. Many organisations use all three at once.

### In practice

- Northwind wants to test a new accounting package that only runs on Windows Server. It needs control of the operating system, so you create an IaaS VM. The command below creates a Linux VM and shows the shape of such a request; you choose the image and the size, and you receive a machine to manage:

```bash
az vm create --resource-group rg-demo --name vm-demo --image Ubuntu2204 --admin-username azureuser --generate-ssh-keys
```

`--image` selects the operating system, `--admin-username` names the first account and `--generate-ssh-keys` creates a key pair for signing in. Notice that you are asked about the operating system, which is a clue that this is IaaS.

- For the Node.js client portal you create a PaaS web app. The first command makes an App Service plan, which is the pool of compute that runs the app, and the second creates the app on it. You are asked for a runtime, never an operating system image to patch:

```bash
az appservice plan create --resource-group rg-demo --name plan-demo --sku B1 --is-linux
az webapp create --resource-group rg-demo --plan plan-demo --name my-unique-app-name --runtime "NODE:24"
```

- Image and runtime names change over time. List the current values with `az vm image list --output table` and `az webapp list-runtimes --os linux` before you copy an example. A runtime is written as the framework, a colon and a version, such as `NODE:24`.

### Common mistakes

- Treating the three models as a ranking from worst to best. None is better; each fits different needs, and the right choice depends on how much control the workload requires.
- Assuming SaaS means no responsibility. You still decide who has accounts, what they can reach and what data is stored.
- Calling any hosted software "PaaS". PaaS is a platform for running your own code or data, not a finished product.
- Choosing IaaS by habit because it feels familiar, then spending months patching servers that a PaaS service would have looked after.

### Key ideas

- The three models differ in where the provider's responsibility ends in the stack of hardware, operating system, runtime, application and data.
- IaaS gives you a virtual machine and leaves you the operating system and everything above it.
- PaaS also manages the operating system and runtime, so you deploy only code and data.
- SaaS is a finished application where you manage only users and settings.
- In every model the data and the access decisions remain yours.

### Key terms

- **IaaS**: the provider manages hardware and virtualisation; you manage the operating system and above.
- **PaaS**: the provider also manages the operating system and runtime; you manage your application and data.
- **SaaS**: the provider manages the whole application; you manage users and settings.
- **Runtime**: the software an application needs in order to run, such as .NET or Node.js.
- **Lift and shift**: moving an existing application to the cloud with as few changes as possible.

## Lesson 3: Public, private and hybrid cloud

The service models in the last lesson describe what the provider manages. This lesson is about a different question: where the cloud runs and who is allowed to use it. The answer gives three deployment models, public, private and hybrid, plus a fourth word, multi-cloud, that often gets mixed up with them. By the end you should be able to describe each one, explain why a real organisation would pick it, and name what a hybrid design needs in order to work.

### Public cloud

A **public cloud** is run by a provider in its own data centres and is open to anyone who signs up and pays. Microsoft Azure, Amazon Web Services and Google Cloud are public clouds. The word "public" does not mean your data is visible to the public. It means the infrastructure is offered to the general market, and many customers share it, each separated from the others by software, as the lesson on resource pooling described.

Everything in lessons 1 and 2 describes the public cloud. You do not buy hardware, you create resources in minutes, and you pay for use. The provider carries the cost of the buildings and equipment and spreads it across all its customers, which is why a small company can use technology that would be out of reach if it had to build it alone. The limits are that you work within the provider's services and rules, and that your data lives on infrastructure you do not own.

### Private cloud

A **private cloud** is cloud-style infrastructure used by one organisation only. It may sit in the organisation's own data centre or be hosted for it by someone else, but nobody else shares it. The important word is "cloud-style". To count as a private cloud it still has to give users self-service, pooled resources and metering, so that a team can request a server from a portal and receive it without raising a ticket and waiting for someone to build it.

Why would anyone choose this? Some organisations face laws or contracts that require data to stay in a specific building or under their direct control. Others have made large investments in hardware that still has years of life. The cost is that the organisation pays for the equipment, the space and the people to run it, and it cannot grow beyond the capacity it bought without buying more. Products such as Microsoft Azure Local and AWS Outposts exist to bring cloud-style services into a customer's own site. Product names change, so confirm the current names in the vendor's documentation.

### Hybrid cloud

A **hybrid cloud** connects an on-premises environment with a public cloud so that they work as one system. Few organisations move everything at once. Most keep some systems where they are and place others in the cloud, and the hybrid model describes the result of doing both.

Take Northwind Accounting from the last lesson. Its Active Directory domain controllers, the servers that hold the staff accounts, stay in the office. It also runs a new client portal in Azure. Staff and clients should not need a second set of passwords, so the portal has to recognise the same accounts. The two sites are therefore joined and share an identity system. That connection is what makes the setup hybrid and not merely "some things in each place". Later modules in this path cover hybrid identity in detail.

Common reasons for a hybrid design are data that must stay on-site for legal reasons, hardware that has not yet reached the end of its life, applications that cannot be moved without being rebuilt, and a wish to migrate in stages instead of all in one weekend. For example, Northwind might keep its main client database in the office while the web front end runs in Azure and talks to it.

### Connecting the two sides

A hybrid design works only as well as the connection between its parts. There are two main choices. A **VPN** (virtual private network) sends encrypted traffic across the ordinary internet. It is quick and cheap to set up, but speed and delay vary because the internet is shared. A dedicated link, such as Azure ExpressRoute or AWS Direct Connect, is a private circuit rented from a network provider that runs straight from your site to the cloud provider. It gives steadier speed and delay, but it costs more and takes weeks to arrange.

This matters because applications are sensitive to **latency**, the time a message takes to travel. A web page in Azure that makes fifty separate queries to a database in the office will feel slow if each query takes a long time to cross the link, even when the bandwidth is large. Teams that ignore the link while designing a hybrid system often discover the problem only after users complain.

### Multi-cloud

**Multi-cloud** means using more than one public cloud provider, for example Azure and AWS together. It is not the same as hybrid, which mixes on-premises with cloud. A company may be hybrid, multi-cloud or both. Organisations choose multi-cloud to use the best service from each provider, to avoid depending on one supplier or because a merger brought two environments together. The cost is that staff must learn two sets of tools, and security, billing and monitoring must be managed in two places.

### In practice

- Northwind asks whether the portal can reach the on-premises database. You check which kind of connection exists. In Azure, this command lists the VPN gateways of a resource group, which is one way a hybrid link is built:

```bash
az network vnet-gateway list --resource-group rg-network --output table
```

The table shows each gateway's name, location and type. If it is empty, there is no VPN gateway there, and the traffic must be using another path or does not exist yet.

- After the link is up, you test it from a machine in Azure by asking whether it can reach the on-premises database server on its port. On Linux, `nc -vz 10.10.0.20 1433` tries to open a connection to port 1433 and reports success or failure, and `ping 10.10.0.20` shows the round-trip time, which is the latency the application will experience.
- When a manager says "we are hybrid", ask what actually connects the two sides. Identity, networking and management tools are the parts that make it one system.

### Common mistakes

- Believing a private cloud is just virtualisation. Without self-service, pooling and metering it is a virtualised data centre.
- Assuming public cloud is automatically less secure. Providers invest heavily in security, and most breaches come from customer misconfiguration.
- Ignoring the network link in a hybrid design, then meeting latency or bandwidth problems after launch.
- Using "hybrid" and "multi-cloud" as if they were the same thing.

### Key ideas

- Public cloud is shared provider infrastructure open to any customer.
- Private cloud is cloud-style infrastructure dedicated to one organisation.
- Hybrid cloud joins on-premises and public cloud so they work together, and depends on the connection between them.
- A VPN is cheaper and quicker to set up, and a dedicated link is steadier and costs more.
- Multi-cloud means more than one public provider and is a separate idea from hybrid.

### Key terms

- **Public cloud**: shared provider infrastructure open to any customer.
- **Private cloud**: cloud-style infrastructure dedicated to one organisation.
- **Hybrid cloud**: on-premises and public cloud used together as one system.
- **Multi-cloud**: using several public cloud providers.
- **VPN**: an encrypted connection across the internet between two networks.
- **Latency**: the time a message takes to travel from one place to another.

## Lesson 4: Elasticity, scale and pay-as-you-go

Cloud computing changes how organisations pay for technology as much as how they run it. Instead of a large purchase sized for the busiest day, you pay as you go and adjust capacity to match demand. That is powerful, but it also means a careless administrator can run up a bill. By the end of this lesson you should be able to explain CapEx and OpEx, tell scaling up from scaling out, distinguish scalability from elasticity, and use the commands that resize a VM and stop paying for one.

### Buying capacity versus renting it

Recall the accounting firm that had to guess the size of its server. Money spent up front on an asset that lasts for years, such as a server, is called **capital expenditure (CapEx)**. It is approved once, paid in full and then written off gradually. Money spent on services as you use them, like an electricity or phone bill, is **operating expenditure (OpEx)**. Moving to the cloud shifts spending from CapEx towards OpEx.

This matters to the business for two reasons. A firm that pays monthly does not need a large sum before it can start, so a new project can begin small and stop if it fails. And it no longer holds capacity it does not use. A server sized for tax season sits idle for nine months of the year, but cloud capacity can be taken up for the busy months and released afterwards. The finance team still has to budget, but the budget becomes a forecast of usage and not a purchase order.

### Scaling up and scaling out

When an application becomes slow because too many people use it, there are two ways to add capacity. **Vertical scaling**, also called scaling up, gives one machine more power, such as more CPU cores or memory. In Azure you resize the VM to a larger size. It is simple, because the application does not change, but there is a ceiling: no single machine can grow forever, and a resize usually restarts the VM, so users notice a short outage.

**Horizontal scaling**, or scaling out, adds more machines that share the work. Instead of one large server, you run four medium ones behind a **load balancer**, a service that spreads incoming requests across them. There is almost no upper limit, and if one machine fails the others carry on. The application must be built to work this way, though. If each copy keeps its own private data, users may see different information depending on which one they reach.

**Scalability** is the ability of a system to cope with more load by either method. It says nothing about who does the scaling or how quickly.

### Elasticity and autoscaling

**Elasticity** adds automation. An elastic system grows when demand rises and shrinks when it falls, without a person doing it. In Azure this is done with **autoscale** rules; AWS has Auto Scaling. A rule might say: if average CPU use across the machines stays above 70% for ten minutes, add one instance, up to a maximum of ten; if it stays below 30%, remove one, down to a minimum of two.

Picture an online shop expecting ten times its normal traffic on a sale day. On-premises it would have to own enough servers for that single day. In the cloud it runs two instances on a normal day, the autoscale rule adds more as the sale begins, and it removes them again that evening. The shop pays for the extra machines for a few hours, not for a year. Notice the difference from scalability: a system can be scalable, because you could add servers by hand, without being elastic.

### How pay-as-you-go billing works

The bill follows usage. Virtual machines are charged for the time they are allocated to you, per second or per hour depending on the service and operating system. Storage is charged per gigabyte stored per month, and data leaving the provider's network is usually charged per gigabyte as well. Each service has its own price list, called a **meter**.

Two details catch beginners. First, Azure charges for compute while a VM is **allocated**, meaning the hardware is reserved for it. If you shut a VM down from inside Windows or Linux, Azure keeps the hardware reserved so the VM can start again at once, and you keep paying for compute. To stop compute charges, you must **deallocate** the VM through Azure, which releases the hardware. Disks attached to the VM continue to be charged because they still hold your data. Second, there is no automatic link between "I stopped using it" and "I stopped paying". Idle and oversized resources cost the same as busy ones, so cost management is a regular part of an administrator's job.

### When the cloud is not cheaper

It is wrong to assume the cloud always costs less. Elasticity saves money when demand varies. A workload that runs at steady, high load around the clock may cost more to rent than to own, because you pay the provider's profit and you never use the "off" button. Providers offer discounts for committing to a one- or three-year term, which narrows the gap for steady workloads, and later modules cover them. The honest question is whether the demand is spiky, uncertain or growing, since those are the cases where renting wins.

### In practice

- Northwind's tax application is slow in March, and monitoring shows the VM's CPU is near 100%. You scale up by resizing it. First list the sizes that the VM's hardware can move to, then resize:

```bash
az vm list-vm-resize-options --resource-group rg-demo --name vm-demo --output table
az vm resize --resource-group rg-demo --name vm-demo --size Standard_D2s_v5
```

The first command lists the sizes available for that VM, and the second changes it to the size you name. Expect a restart, so tell users before you do it.

- In the summer the application is hardly used. A VM that is shut down from inside the operating system is still billed for compute. Deallocate it instead, and start it again when it is needed:

```bash
az vm deallocate --resource-group rg-demo --name vm-demo
az vm start --resource-group rg-demo --name vm-demo
```

- `az vm get-instance-view --resource-group rg-demo --name vm-demo --query "instanceView.statuses[].displayStatus"` shows the state. "VM deallocated" means compute billing has stopped, while "VM stopped" means it has not.

### Common mistakes

- Thinking cloud is always cheaper. A steady workload running around the clock can cost more than owned hardware.
- Confusing scalability with elasticity. Scalability is the ability to grow; elasticity is growing and shrinking automatically.
- Stopping a VM from within its operating system and assuming billing stops.
- Scaling out an application that was not designed for several copies, so users see inconsistent data.
- Choosing a very large VM "to be safe" and never checking whether it is used.

### Key ideas

- CapEx is up-front asset spending and OpEx is ongoing service spending; cloud moves spending towards OpEx.
- Scaling up makes one machine bigger, and scaling out adds more machines behind a load balancer.
- Scalability is the ability to grow, while elasticity is automatic growth and shrinking.
- Compute billing stops only when a VM is deallocated, and disks keep costing money.
- Cloud saves most when demand varies, and steady workloads can cost more than owned hardware.

### Key terms

- **CapEx / OpEx**: up-front asset spending versus ongoing service spending.
- **Scale up / scale out**: a bigger machine versus more machines.
- **Load balancer**: a service that spreads requests across several machines.
- **Elasticity**: automatic scaling in both directions.
- **Autoscale**: rules that add or remove instances based on measurements such as CPU use.
- **Deallocate**: stop a VM and release its reserved hardware so compute billing stops.

## Lesson 5: How Azure and AWS compare

Azure and Amazon Web Services (AWS) are the two largest public clouds, with Google Cloud in third place. Job advertisements name one or the other, and a team often uses both, so an administrator is expected to move between them. The good news is that the ideas carry across: only the names, defaults and portals differ. By the end of this lesson you should be able to translate between the two providers' vocabularies, explain how each organises accounts and locations, and know which entry-level certification covers each.

### The same building blocks under different names

Every public cloud has to offer the same basic things, because customers need the same basic things. Someone must run virtual machines, store files, connect networks, control who may do what, record what is happening and let you describe your setup in code. Each provider built its own service for each job and gave it its own name. Once you know what job a service does, you can guess its counterpart.

| Job | Azure | AWS |
| --- | --- | --- |
| Virtual machines | Azure Virtual Machines | Amazon EC2 |
| Object storage (files kept as objects in containers) | Azure Blob Storage | Amazon S3 |
| Private network | Azure Virtual Network | Amazon VPC |
| Identity and permissions | Microsoft Entra ID with Azure RBAC | AWS IAM |
| Monitoring | Azure Monitor | Amazon CloudWatch |
| Infrastructure as code | Bicep and ARM templates | AWS CloudFormation |

Use the table as a translation aid and not as a promise of identical behaviour. A "Blob container" in Azure plays roughly the part of an "S3 bucket" in AWS, but names, limits, default settings and prices differ, so always read the documentation of the provider you are actually working with. **Infrastructure as code** means writing the description of your servers and networks in a file that a tool then builds, so that the setup can be repeated and reviewed. A later module teaches it.

Take a request you will hear often: "move our file share to the cloud". In Azure you might create a storage account, which is the Azure container for storage services, and use a file share inside it, or put the files in Blob Storage if applications read them over the web. In AWS the nearest choices are Amazon S3 for objects and Amazon EFS or FSx for shared file systems. The question that decides it is the same in both: do people open the files like a drive on a Windows machine, or does software fetch them by name over the web? Ask that first, and the service name follows.

Each provider also gives you the same three ways to work. There is a web portal for exploring and one-off changes, a command-line tool (`az` for Azure and `aws` for AWS) for repeatable work, and code-based templates for building whole environments. Portals are redesigned often, so rely on the command line and on concepts.

### Locations: regions and availability zones

Both providers organise their physical locations the same way. A **region** is a geographic area, such as West Europe or US East, that contains one or more data centres. Inside many regions are **availability zones**, which are separate data centres with their own power, cooling and network, close enough to talk quickly to each other and far enough apart that one fire or power cut does not take out both. If you run copies of a service in two zones, one failing building does not stop it. Choosing a region is one of the first decisions you make, because it affects the delay for your users, the price and sometimes the law that applies to your data. The next modules cover regions in depth.

### Accounts, subscriptions and resource groups

Here the two providers differ most. In AWS the basic container is the **account**: you create resources inside an account, the account receives the bill, and it is the main security boundary. Large companies use AWS Organizations to manage many accounts together.

Azure adds more levels. Your sign-ins live in a **Microsoft Entra ID tenant**, a directory of users and groups that your organisation owns. Inside it you create one or more **subscriptions**, each of which is both a billing boundary, because costs are reported for it, and an access boundary, because permissions can be granted on it. Inside a subscription, resources are placed in **resource groups**, which are containers for things that belong together and share a life cycle, such as the VM, disk and network card of one application. Deleting a resource group deletes everything in it.

AWS has no exact twin of the resource group. Related resources are usually kept together with accounts and **tags**, which are labels you attach to resources, with a separate Resource Groups feature that collects resources by tag. Remember when moving between the two: in Azure you ask "which subscription and resource group?", and in AWS "which account and which region?".

### Which one should you learn first?

Choose by where the jobs are and what your team already uses, not by brand. Azure fits especially well with Windows Server, Active Directory and Microsoft 365, which is why this path uses it as the main example and why it is a natural next step for Windows administrators. AWS has the largest share of the market overall. Demand differs by country and industry, so look at the vacancies near you.

Each provider has an entry-level certification that tests the concepts in this module: Microsoft Azure Fundamentals (exam AZ-900) and AWS Certified Cloud Practitioner. Neither requires hands-on experience, and either is a sensible first milestone. Since the concepts transfer, the effort of learning one makes the other noticeably shorter.

### In practice

- You are asked which regions your Azure subscription may use. This lists their names after you sign in with `az login`:

```bash
az account list-locations --query "[].name" --output tsv
```

`--query` filters the JSON result with a JMESPath expression, and `--output tsv` prints plain values one per line.

- The AWS counterpart needs credentials configured with `aws configure` or single sign-on. It lists the regions that are enabled for your account:

```bash
aws ec2 describe-regions --query "Regions[].RegionName" --output text
```

- Before changing anything in a customer's AWS environment, confirm who you are signed in as. The same check in Azure tells you which subscription is active:

```bash
aws sts get-caller-identity
az account show --query "{name:name, id:id}" --output table
```

- When you meet an unfamiliar service name in a job description, find its counterpart in the table first and then read that service's documentation page to see where it differs.

### Common mistakes

- Assuming a service with the same purpose behaves identically. Limits, defaults and prices differ.
- Choosing a provider by brand rather than by what the workload and the team's skills need.
- Studying only one portal's menus. Portals change often, while concepts and command-line tools change slowly.
- Looking for a resource group in AWS, or an account in Azure, and concluding that a feature is missing when it is simply organised differently.

### Key ideas

- Azure and AWS provide the same kinds of service under different names, so learning the concept transfers to both.
- Both use regions and availability zones to place resources and to keep services running through a failure.
- AWS organises around accounts, while Azure uses a tenant, subscriptions and resource groups.
- Azure fits closely with Windows Server, Active Directory and Microsoft 365.
- AZ-900 and AWS Certified Cloud Practitioner are the entry-level certifications.

### Key terms

- **Region**: a geographic area with one or more data centres.
- **Availability zone**: a separate data centre inside a region.
- **Tenant**: your organisation's Microsoft Entra ID directory of users and groups.
- **Subscription**: Azure's billing and access boundary.
- **Resource group**: an Azure container for related resources.
- **Tag**: a label attached to a resource to organise it and track its cost.
- **Infrastructure as code**: describing servers and networks in files that a tool builds.
