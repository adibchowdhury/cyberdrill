# Module 72: Hybrid Cloud and Azure Arc

Not every server can move to the cloud, and some should not. This module teaches hybrid cloud: running part of an environment on-premises and part in the cloud, and managing both from one place. You will learn why companies stay hybrid, how Azure Arc projects on-premises servers into Azure, how to apply policy and monitoring to them, what hybrid networking and identity need, and how to decide between staying hybrid and migrating fully.

## Lesson 1: What hybrid cloud means

Picture a furniture company, Contoso, that has spent two years moving its web shop to Azure. The shop now runs in the cloud, but a file server in the factory office still holds the cutting machine's design files, and an old stock-control program still runs on a Linux server in a back room because its vendor will not support it anywhere else. Contoso is not "half finished". It is running a **hybrid cloud**: on-premises infrastructure (servers in its own rooms, whether a server room, a data centre or a branch office) and public cloud services, used together and ideally managed as one estate. After this lesson you should be able to explain why organisations stay hybrid on purpose, how that differs from multi-cloud, and what problem hybrid creates that the rest of this module solves.

### Why companies stay hybrid

Moving a workload is work, and sometimes the work is not worth doing or not allowed. Contoso's reasons are typical. The stock-control program cannot move because its vendor does not support a cloud version yet. The factory file server holds very large design files that the cutting machines read many times a day, and reading them across a slow internet link would stall production. Contoso also bought that server only last year, so retiring it now would waste money. Other organisations have a legal reason instead: a rule that certain data must stay inside a country or a building, called **data residency**. Some need very low **latency**, the delay before a response arrives, to equipment such as factory controllers, which cannot wait for a round trip to a data centre hundreds of kilometres away. And many are simply in the middle of a migration that will take years.

For all of these, hybrid is a deliberate design and often a long-term one, not a migration that failed. A cloud administrator's job is to make that design safe and manageable, and to know when each exception should end.

### Hybrid is not multi-cloud

The two words get mixed up. Hybrid means on-premises plus cloud. **Multi-cloud** means using more than one cloud provider, for example Azure for the web shop and AWS for analytics. An organisation can be one, the other or both. This module is about hybrid. If you say "hybrid" in a meeting and mean "Azure and AWS", people will plan the wrong project. The distinction matters because the tools and risks differ. A hybrid project needs a network link to a building and a plan for hardware you still own. A multi-cloud project needs skills in two providers' portals, billing and identity systems. Azure Arc can manage servers sitting in another provider's cloud, so the words overlap in practice, but the questions you ask at the start are still different.

### The problem hybrid creates: two ways of working

Running in two places is not the hard part. The hard part is that each place comes with its own tools. In Azure, the **control plane**, the management layer that configures and governs resources separately from the workloads running on them, shows every resource in one list, and you can tag it, assign policy to it, collect its logs and check its security recommendations. The factory server has none of that. Its inventory is a spreadsheet, its patching is whatever someone remembers to do, and its monitoring is a different product that only one person understands. Over time the organisation ends up with two sets of rules, and the on-premises set is usually the weaker one, even though attackers do not care where a server lives.

Look at it from the point of view of the person who is asked, "Which of our servers are missing this month's security patches?" For the cloud half the answer is a report. For the on-premises half it is a week of emails. Hybrid management tries to make the answer the same report for both.

### Three ways to approach it

There are three broad approaches, and it helps to name them because the rest of the module and the exam material use all three.

The first is to **extend the cloud's management to the machines you already have**. The servers stay exactly where they are, and a small agent makes them appear in the cloud portal as resources. This is Azure Arc, which the next lesson covers, and the AWS counterpart is AWS Systems Manager. The second is to **run cloud-style hardware in your own site**: Azure Local, Azure Stack Hub and AWS Outposts put cloud-managed infrastructure into your building, which suits workloads that must stay local but should be operated like cloud resources. These are platforms you buy or rent, which lesson 5 returns to. The third is to **connect the networks and identities** (a VPN or private circuit, and one set of user accounts) while still managing the two sides with separate tools. Lesson 4 covers that, and almost every hybrid design needs it whichever of the first two it chooses.

### Take stock before you onboard anything

You cannot manage servers you have not listed. The first practical step in any hybrid project is an inventory that records, for each server, what it runs and why it stays. The list also tells you what to check before connecting it: whether it can make outbound connections to the internet, which operating system and version it runs (Arc supports a defined list of them), and which person or team owns it. Servers with no owner are a finding in themselves.

### In practice

Before onboarding anything, write the inventory down with the reason each server stays. A simple table is enough:

```text
Server      OS               Role            Why it stays
srv-fs01    Windows Server   File server     Large local data, slow WAN
srv-erp01   Linux            Legacy ERP      Vendor does not support cloud
```

The "Why it stays" column matters more than it looks. It is what lets you review the decision later, and it separates a server that must stay from one that was simply forgotten. For each row, also ask the three questions above: outbound internet access, operating system and version, and owner.

### Common mistakes

- Treating hybrid as a failed migration. For many workloads it is a deliberate, long-term design.
- Using "hybrid" and "multi-cloud" as if they meant the same thing.
- Leaving on-premises servers outside inventory, policy and security monitoring because "they are not in the cloud".

### Key ideas

- Hybrid cloud is on-premises infrastructure and cloud services used together, and companies choose it for real reasons: unsupported applications, recent hardware, data residency, low latency and slow migrations.
- Hybrid is not multi-cloud, which means more than one cloud provider.
- Hybrid's main problem is split management: separate tools and rules for inventory, patching, monitoring and security.
- The approaches are to extend cloud management to existing machines (Azure Arc), to run cloud-style hardware on site (Azure Local, Azure Stack Hub, AWS Outposts), and to connect networks and identity.
- Start with an inventory that records what each server does, why it stays and who owns it.

### Key terms

- **Hybrid cloud**: on-premises infrastructure and cloud services used together.
- **Multi-cloud**: using more than one cloud provider.
- **Control plane**: the management layer that configures and governs resources, as opposed to the workload running on them.
- **Data residency**: a requirement that data stays in a specific place or country.
- **Latency**: the delay before a response arrives.

## Lesson 2: Azure Arc

Contoso's file server `srv-fs01` is a physical Windows server in a factory office. It is not an Azure resource, so the Azure portal knows nothing about it: no tags, no policy, no place in the resource list. **Azure Arc** fixes that without moving anything. It extends the Azure control plane to machines and services that run outside Azure, so each one is represented in Azure as a resource you can organise, govern and monitor. The server keeps running in the factory office. Only its management shows up in Azure. By the end of this lesson you should understand how a server becomes "Arc-enabled", what the agent does and what network access it needs, and how to onboard servers safely.

### What gets installed and what appears in Azure

To bring a server under Arc, you install the **Azure Connected Machine agent** on it. The agent runs as a service on a Windows or Linux machine, whether it is a physical server or a virtual machine on your own hypervisor or in another cloud. Once the agent connects, Azure creates a resource for the machine of type `Microsoft.HybridCompute/machines`, in the subscription and resource group you chose. This is an **Arc-enabled server**. It has a resource ID like any Azure resource, so you can put it in a resource group beside native Azure resources, tag it, and assign Azure RBAC roles and Azure Policy to it. One caution from the documentation: do not install the agent on virtual machines that already run in Azure. They already have these capabilities. An Azure VM is used with Arc only to simulate an on-premises machine for testing.

Arc is not limited to servers. It also covers Kubernetes clusters, SQL Server instances and virtual machines on platforms such as VMware vSphere. This module follows servers, because they show the idea most clearly.

### How the agent talks to Azure

A question every network team asks first is, "What do I have to open in the firewall?" The answer for Arc is pleasantly small. The agent makes **outbound** connections to Azure over TCP port 443, which is ordinary HTTPS, and Azure never has to connect inbound to the server. This is why you can Arc-enable a machine in a factory behind a strict firewall: you only need to allow the Azure endpoints the agent uses, which Microsoft publishes as a list of URLs and service tags. If your network requires a proxy, you can configure the agent to use one. To reduce the number of endpoints you must allow, Azure offers the Arc gateway, and to avoid the public internet for this traffic you can set up an Arc private link scope.

Because the connection is outbound and encrypted, a server that loses its internet connection does not stop working. It keeps running its workload. It just stops reporting to Azure, and management changes cannot reach it until it reconnects. Lesson 3 returns to what that means for policy.

### Identity: how Azure knows the machine is who it says it is

Each Arc-enabled server gets a **system-assigned managed identity**, the same kind of identity an Azure VM can have. Extensions and policy use it to act on the machine and to reach Azure services without any password stored on the server. This is the hybrid version of what you learned in module 14: a workload proving who it is through the platform instead of through a secret you have to protect. It also means the machine's rights are separate from any person's: you can give the server's identity access to one storage account or Key Vault and nothing else, and remove it by deleting the Arc resource. Do not confuse it with how people sign in to the server. Users of a domain-joined Windows server still sign in with Active Directory, as lesson 4 explains.

### Permissions for onboarding

Whoever connects the machine needs rights in two places: administrator on the machine itself (root on Linux, a member of the local Administrators group on Windows) and a suitable role in Azure. The built-in role **Azure Connected Machine Onboarding** exists for this. It allows an identity to add machines to Azure without letting it manage everything else in the resource group, so it follows least privilege. The Contributor role on the resource group also works but grants far more than the job needs.

For one server, you can sign in interactively as yourself. For fifty, that does not scale and it also means a powerful account is typed into many servers. Instead, create a **service principal** (an identity for an application or script, covered in module 14), give it only the onboarding role, and let the onboarding script use it. It is used only while connecting and for nothing else.

### What it costs, and the AWS equivalent

The core Arc capabilities for servers, meaning inventory, tags, RBAC and assigning Azure Policy to resource-level rules, carry no extra charge. The services you attach are billed under their own pricing: Microsoft Defender for Cloud plans, Azure Monitor data ingestion, and Azure Policy machine configuration for checks inside the operating system, for example. Do not tell a manager "Arc is free" without that qualification.

AWS has a comparable idea. With AWS Systems Manager **hybrid activations**, you create an activation, install the SSM Agent on an on-premises server and register it with the activation code, and the server then appears as a managed node you can patch and run commands against. The details differ, but the principle is the same: a small agent, outbound connectivity and a cloud-side record of the server.

### In practice

Register the resource providers once per subscription, then add the Azure CLI extension for Arc-enabled servers:

```bash
az provider register --namespace Microsoft.HybridCompute
az provider register --namespace Microsoft.GuestConfiguration
az provider register --namespace Microsoft.HybridConnectivity
az extension add --name connectedmachine
```

Each `az provider register` line turns on an Azure service that Arc needs in your subscription. It is a one-time step, and onboarding fails with a clear error if you skip it. In the portal, open **Azure Arc > Machines > Add/Create > Add a machine** and generate an onboarding script. Run it on the server from an elevated PowerShell prompt (Windows) or as root (Linux). Its key step installs the agent and then runs this:

```powershell
azcmagent connect --resource-group "rg-onprem" --tenant-id "<tenant-id>" --subscription-id "<subscription-id>" --location "westeurope" --cloud "AzureCloud"
```

`azcmagent` is the agent's own command-line tool. `connect` registers this machine in the named resource group and subscription, and `--location` is the Azure region where its resource record is stored, which is not where the server physically is. Afterwards, check from both sides. On the server, `azcmagent show` prints the agent's connection state and `azcmagent check` tests that the needed endpoints can be reached, which is the first thing to run if connecting fails:

```powershell
azcmagent show
azcmagent check
```

In Azure, list the machines in the resource group. A `Connected` status means the agent is reporting:

```bash
az connectedmachine list --resource-group rg-onprem --output table
```

For many servers, use the service principal with the onboarding role rather than signing in interactively on each one. Be careful with cloned servers: if you clone a server or restore it as a second copy after the agent was installed, two machines claim to be one Azure resource. Onboard each machine after it has been cloned, with a script.

### Common mistakes

- Blocking outbound access to Azure endpoints and wondering why `azcmagent connect` fails. `azcmagent check` tests connectivity.
- Putting every server in one resource group with no tags, so nobody knows which team owns what.
- Using a high-privilege account for onboarding scripts instead of the onboarding role.
- Believing Arc moves or copies the workload. The server keeps running where it is.

### Key ideas

- Azure Arc extends the Azure control plane to machines outside Azure, so they appear as Azure resources without moving.
- The Connected Machine agent makes outbound HTTPS connections on port 443, so no inbound firewall rule is needed, and a proxy, Arc gateway or private link scope can be used.
- Each Arc-enabled server has a managed identity, so extensions and policy act without stored passwords.
- Onboard with the Azure Connected Machine Onboarding role, ideally through a service principal for many servers.
- Basic Arc management has no extra charge, but services you attach are billed separately. AWS Systems Manager hybrid activations are the equivalent idea.

### Key terms

- **Azure Arc**: the Azure service that projects non-Azure resources into Azure for management.
- **Connected Machine agent**: the agent (`azcmagent`) that connects a server to Azure Arc.
- **Arc-enabled server**: a non-Azure machine represented as an Azure resource.
- **Service principal**: an identity for an application or script rather than a person.
- **Hybrid activation**: the AWS Systems Manager method for registering on-premises servers.

## Lesson 3: Governing on-premises servers

Contoso now has `srv-fs01` and `srv-erp01` showing in the Azure portal. Seeing them is only the start. The reason to Arc-enable a server is that the tools you already use for Azure resources now work on it. This lesson walks through what those tools do for an on-premises server, using the same two Contoso machines, and where their limits are. By the end you should be able to organise Arc servers, assign rules to them, collect their logs and understand what happens when one goes offline.

### Organising: tags, resource groups and RBAC

The resource record of an Arc-enabled server behaves like any other. You place it in a resource group and tag it with facts such as `site=Leeds`, `owner=it-ops` and `environment=production`. Those tags feed cost reports and let you filter the list to "everything in the Leeds factory". Choose the layout before you onboard many machines. One resource group per site, or per owning team, is easier to govern than one group holding every server.

**Azure RBAC** controls who can see or change the Arc resource: delete it, edit tags, install extensions. It does not give anyone a login on the server itself. Local administrator rights on the machine still come from Windows or Linux. This distinction catches people out. Giving a colleague Reader on the resource group does not let them open a remote session, and removing someone's Azure role does not remove their local account.

### Azure Policy: rules that apply to the resource

**Azure Policy** evaluates resources against rules and reports whether each one is compliant. You assign a policy at a scope (a resource group, a subscription or a management group), and everything beneath that scope, including Arc-enabled servers, is checked. A rule such as "every resource must have an `owner` tag" works for Arc servers exactly as it does for Azure VMs. This is how Contoso can apply one rule to the factory server and the web shop without writing it twice.

One effect to understand: a policy with a Deny effect blocks new or changed resources that break the rule, but it does not delete existing ones. Servers that are already in the scope simply show as non-compliant. If you assign a Deny policy to a resource group full of servers and expect them to be fixed, nothing happens. You fix them, or you use a remediation effect.

### Azure Machine Configuration: rules about the inside of the machine

The policies above only look at the Azure resource: its tags, its location, its settings. They cannot tell you whether the Windows firewall is on inside the server or whether a Linux server permits password logins over SSH. **Azure Machine Configuration** (formerly called Guest Configuration) closes that gap. A policy of this kind installs an extension on the server, which checks settings inside the operating system against a baseline and reports the result back to Azure. It is how you audit a security baseline across servers in a room you cannot walk into.

### Extensions and monitoring

An **extension** is an add-on installed on the server through the Connected Machine agent, so you do not have to log in to it. Common examples are the Azure Monitor Agent, the components of Microsoft Defender for Servers, and a Custom Script extension that runs a script you supply. You install them from the portal's **Extensions** blade, the CLI, or a template.

For monitoring, the Azure Monitor Agent sends logs and metrics to a **Log Analytics workspace**, the store where Azure Monitor keeps log data and where you query it (module 49). Installing the agent is not enough. You must also create a **data collection rule**, which states exactly what to collect, such as Windows event logs or the system log, and which workspace receives it, and associate that rule with the machine. Without a rule the agent runs and sends nothing. Be choosy about what a rule collects, because workspace billing depends on the volume ingested. Collecting every log from every server is the quickest route to a surprising bill.

### Patching with Azure Update Manager

**Azure Update Manager** assesses which updates a server is missing and can schedule installation in maintenance windows, for Arc-enabled servers as for Azure VMs. This answers the earlier question, "Which servers are missing this month's patches?", with a report. Arc does not patch anything by itself. Someone must enable the assessment and create the schedule, and the schedule should respect the server's job: the file server can be patched on a Sunday night, but a server that runs a production line needs a window agreed with the factory. Update Manager reports what was installed and what failed, so a missed patch shows up as a line in a report instead of being discovered after an incident (module 59 covers patching in depth).

### When a server is offline

Everything above depends on the agent being connected. If the factory loses its internet link for a weekend, the server runs normally, but it stops sending logs and compliance results, and policy or extension changes you make wait until the link returns. The agent sends a heartbeat every five minutes, and when Azure stops receiving it the status changes to disconnected within 15 to 30 minutes. A machine that stays disconnected for 45 days might become expired, and an expired machine cannot be managed through Arc until an administrator disconnects it and connects it again. Treat a disconnected server as an alert, because "no data" can mean "healthy and quiet" or "cut off", and the status is how you tell the difference. Set an alert on the connection status, and when one fires, check from the server with `azcmagent show` before assuming Azure is at fault: the usual causes are a changed firewall rule, an expired proxy password or a stopped agent service.

### In practice

Tag a machine with its site and owner, then assign a built-in policy to the resource group. Built-in definitions are identified by a GUID, so find the definition by its display name instead of guessing its ID:

```bash
az tag update --resource-id $(az connectedmachine show --name srv-fs01 --resource-group rg-onprem --query id -o tsv) --operation Merge --tags site=Leeds owner=it-ops

az policy definition list --query "[?displayName=='Require a tag on resources'].name" -o tsv
az policy assignment create --name require-owner-tag --display-name "Require owner tag" --policy <definition-name> --params '{"tagName":{"value":"owner"}}' --resource-group rg-onprem
```

The first command looks up the machine's resource ID inside `$(...)` and merges two tags into the existing ones, rather than replacing them. The second prints the definition's name (the GUID) so you can paste it into `<definition-name>` in the third, which assigns the rule to `rg-onprem` with `owner` as the required tag. Policy evaluates on a cycle, so results do not appear instantly. Check compliance afterwards:

```bash
az policy state list --resource-group rg-onprem --query "[].{resource:resourceId, state:complianceState}" --output table
```

Each row shows a resource and `Compliant` or `NonCompliant`. For monitoring, open the machine's **Extensions** blade, add the Azure Monitor Agent, and associate a data collection rule so that data actually flows. Confirm it by querying the workspace for recent heartbeat records from the machine.

### Common mistakes

- Installing the monitoring extension but never creating a data collection rule, so no data arrives.
- Assigning a Deny policy to a resource group that already has servers and not realising existing ones only become non-compliant.
- Forgetting that policy and extensions fail silently for servers that have lost connectivity.
- Collecting every log from every server and getting a surprising Log Analytics bill.

### Key ideas

- Arc-enabled servers use the same tags, resource groups, RBAC and Azure Policy as Azure resources. RBAC controls the Azure resource, not logins on the server.
- Azure Policy evaluates the resource at a scope. A Deny effect blocks new changes but leaves existing servers non-compliant.
- Azure Machine Configuration checks settings inside the operating system, such as security baselines.
- Extensions install capability through the agent. Azure Monitor needs a data collection rule to collect anything, and a Log Analytics workspace to store it.
- Azure Update Manager assesses and schedules patching only when you set it up.
- Management depends on the agent being connected. A disconnected server keeps running but stops reporting.

### Key terms

- **Azure Machine Configuration**: policy-based auditing and configuration of settings inside a machine.
- **Extension**: an add-on installed on an Arc-enabled server through the agent.
- **Log Analytics workspace**: the store where Azure Monitor keeps log data.
- **Data collection rule**: a definition of what data an agent collects and where it sends it.
- **Azure Update Manager**: the Azure service that assesses and schedules operating system updates.

## Lesson 4: Hybrid networking and identity

A hybrid estate has two halves that must talk to each other, and two sets of people who must be able to sign in to both. If Contoso's web shop in Azure needs to read stock levels from `srv-erp01` in the back room, packets have to travel between the two sites, names have to resolve, and the shop's identity has to be allowed in. This lesson covers the private connection, address planning, DNS and identity. By the end you should be able to explain the options for linking a site to Azure and the planning mistakes that are expensive to undo.

### Linking an on-premises network to Azure

There are two main ways to connect. A **site-to-site VPN** builds an encrypted tunnel between your on-premises network and an Azure virtual network over the ordinary internet. It is quick to set up and inexpensive, but its speed and delay depend on the public internet. **ExpressRoute** is a private circuit from a connectivity provider to Azure that does not cross the public internet, which gives more predictable performance and is used when volume or reliability justifies the cost. AWS has the same pair: Site-to-Site VPN and Direct Connect.

On the Azure side, the tunnel ends at a gateway. A common layout is **hub-and-spoke**: the VPN or ExpressRoute gateway, and often a firewall, sit in a central hub virtual network, and each workload has its own spoke virtual network peered to the hub (module 32), and the tunnel itself is the subject of module 36. Traffic between the office and any workload passes through the hub, so there is one place to inspect it.

### Plan addresses before you build

Two networks that are connected must not use the same IP address range, because a router cannot tell which side an address belongs to. If the Leeds office uses `10.10.0.0/16`, no Azure virtual network connected to it can also use that range. Planning this is a simple table written before anyone builds anything. Discovering an overlap after the tunnel exists means renumbering networks, which is painful and risky. Leave room for growth too, because some sites will be added later. A practical habit is to keep one master list of every range in use, on-premises and in the cloud, and to allocate new ranges from it, never from memory. Many organisations also reserve a block for future branch offices so that a new site does not collide with an existing virtual network. Remember the small private ranges that home routers use, such as `192.168.0.0/24`: staff who connect to the office by VPN from home can clash with them.

### Arc does not need the VPN

This is a point worth separating clearly. Arc itself only needs the agent to make outbound HTTPS connections, as lesson 2 explained. It does not need a VPN or ExpressRoute. A VPN is for the traffic of your workloads: the shop calling the stock server by private address, or a backup flowing to the cloud. Arc and the VPN are independent. A server can be Arc-enabled with no private link at all, and a site can have a VPN with no Arc. If you want the Arc management traffic to avoid the public internet too, you add an Azure Private Link scope, but that is an optional hardening step.

### DNS across both sides

People type names, not addresses. For the shop to reach `srv-erp01.contoso.local`, Azure must be able to resolve that on-premises name, and on-premises machines must be able to resolve names of private resources in Azure. By default, neither side knows the other's names. The usual fix is **conditional forwarding**: each side's DNS servers send queries for the other side's domain to the other side's resolver. In Azure, **Azure DNS Private Resolver** is a managed service for this. DNS is the most frequent cause of a hybrid link that "works" for ping but fails for applications, so plan it with the network.

### Identity: one account in both places

Many organisations keep **Active Directory Domain Services** on-premises, and synchronise users to **Microsoft Entra ID** so that a person has one account that works for both on-premises and cloud sign-in. The synchronising tools are Microsoft Entra Connect and Cloud Sync (module 16). Decide what to synchronise: pushing every account, including old service accounts and administrators, to the cloud enlarges what an attacker can reach.

Machine identity is a separate topic from user identity. An Arc-enabled server has a managed identity for talking to Azure, while a domain-joined server still authenticates its users against Active Directory. Keeping the two ideas apart avoids confusion when you troubleshoot why a person cannot sign in or a server cannot read a storage account. Also remember that a synchronised account is only as safe as its on-premises original. If someone's Active Directory password is stolen, the same password reaches the cloud account unless you add multi-factor authentication and Conditional Access (module 13), so a hybrid identity design always includes both.

### In practice

Check from the server that it can reach Azure over HTTPS, and read the agent's connection state. Replace `westeurope` with the region you onboarded to:

```powershell
azcmagent check --location westeurope
azcmagent show
```

`check` tests each endpoint and reports which ones fail, so you can hand a precise list to the firewall team. Next, compare the address plans before connecting the networks. Write them side by side:

```text
On-premises LAN:       10.10.0.0/16
Azure hub VNet:        10.20.0.0/16
Azure spoke VNet:      10.21.0.0/16
```

None of these overlap, and the spokes leave space for more. After the link is up, test both name resolution and the application port, because they fail for different reasons:

```powershell
Resolve-DnsName srv-fs01.contoso.local
Test-NetConnection 10.20.0.4 -Port 443
```

If `Resolve-DnsName` fails, look at DNS forwarding. If it works but `Test-NetConnection` shows `TcpTestSucceeded : False`, look at routes and firewall rules.

### Common mistakes

- Overlapping address ranges that are only discovered after the VPN is built.
- Assuming a VPN is required for Arc, or that Arc replaces a VPN for application traffic.
- Syncing every account, including service and admin accounts, to the cloud without a plan.
- Ignoring DNS until applications fail to find each other.

### Key ideas

- A site-to-site VPN is an encrypted tunnel over the internet. ExpressRoute is a private circuit. AWS's equivalents are Site-to-Site VPN and Direct Connect.
- Hub-and-spoke places the gateway and firewall in a hub, with workload networks peered to it.
- Connected networks must not overlap, so plan address ranges first.
- Arc needs only outbound HTTPS. A VPN carries workload traffic and is independent of Arc.
- DNS needs conditional forwarding or Azure DNS Private Resolver, and identity usually means synchronising Active Directory to Entra ID, with a choice about which accounts to include.

### Key terms

- **Site-to-site VPN**: an encrypted tunnel between two networks over the internet.
- **ExpressRoute**: a private connection from on-premises to Azure through a provider.
- **Microsoft Entra Connect**: a tool that synchronises on-premises Active Directory identities to Entra ID.
- **Hub-and-spoke**: a network layout with shared services in a central hub.
- **Conditional forwarding**: sending DNS queries for a specific domain to a specific DNS server.

## Lesson 5: Choosing between hybrid and full migration

Contoso's finance director asks a fair question: "Why are we paying to run two environments? Why not move everything?" The answer is a decision per workload that you can justify in money and risk terms, not a general preference for the cloud or for the server room. This lesson gives you the options, the tests for choosing, what Arc does and does not do, and a one-page record that keeps the decision honest. By the end you should be able to recommend "stay", "stay and manage with Arc", or "migrate" for a server and defend it.

### The platforms for staying on-site

Arc manages servers you already own. Some workloads must stay local but benefit from cloud-style operations, and then the platforms in this group apply. **Azure Local** (formerly Azure Stack HCI) runs virtual machines and containers on hardware in your own site, managed through Azure. **Azure Stack Hub** is a larger on-premises environment that offers Azure-like services. On AWS, **AWS Outposts** places AWS-managed racks or servers in your data centre. The difference from Arc matters: Arc is software that manages machines you own, while these three are hardware platforms you buy or rent. A factory that needs millisecond response from a local controller and wants cloud-style management might choose Azure Local. A factory that only needs its existing server inventoried and patched needs Arc.

### When to stay and when to move

Think in terms of what is forcing the answer. Stay hybrid when data residency or latency requires it, when the application is unsupported in the cloud, or when hardware has not yet reached the end of its useful life. Keeping an unsupported but working system is often cheaper than rewriting it. Migrate fully when the hardware is at end of life and a refresh would be expensive, when a data centre lease is ending, or when the workload would gain from cloud services such as scaling, managed databases or built-in redundancy. Each reason should be a fact you can check, such as a lease date or a vendor statement, not a feeling.

Often the honest answer is mixed. A server may stay on-premises for now but be Arc-enabled so it is governed meanwhile, with a date by which the decision is reviewed. That is better than doing nothing and better than a rushed migration.

### A worked decision

Apply the tests to Contoso's two servers. For `srv-erp01`, the vendor statement settles it: no supported cloud version exists, so the server stays, is Arc-enabled so that it is inventoried, patched and monitored like everything else, and gets a review date tied to the vendor's next major release. For `srv-fs01`, the hardware is a year old, so there is no refresh to avoid, but the design files are large and the cutting machines read them constantly. Before moving it, measure: how many gigabytes are read per day, and what the office's internet link can carry. If the numbers show the link is the bottleneck, the file server stays on site. If a faster link is planned, the review date is set for when it arrives. Notice that neither decision rests on a general feeling about the cloud. Each rests on a fact someone can check.

### What Arc does not do

Overselling Arc causes real disappointment, so be exact. Arc does not migrate a workload: the server stays where it is. It does not make a server highly available, since if the hardware fails, the application is down. It does not replace backup. It does not patch the server unless you configure Azure Update Manager. It does not manage the physical hardware, such as disks, power or firmware. And its management actions depend on connectivity to Azure. What it gives you is consistent inventory, governance, security monitoring and update management for machines that would otherwise sit outside all of that. Say "Arc gives us cloud-style management of on-premises servers", never "Arc gives us the cloud on-premises". Elasticity, managed services and the provider running the hardware do not come with it. A useful test before you promise anything is to ask, for each capability, "who fixes it when it breaks?" For the operating system's settings and the monitoring data it is Azure's tooling, which you configure. For a failed power supply or a full disk it is still you.

### Cost and ownership

Arc's basic management has no extra charge, but the Defender plans, monitoring data and any other services you attach do. Estimate those before promising savings. And a hybrid design still needs an owner: someone responsible for each server, a review date and a rule for when it is reconsidered. Without that, a temporary exception quietly becomes permanent, and in five years the factory still runs the same unsupported server with nobody remembering why. Write exit criteria into the note: for example, "move when the vendor releases a supported version, or when the hardware warranty ends in 2028, whichever is first". Then the review date becomes a check against facts, not a debate.

### In practice

Write a one-page decision note for each server. It takes ten minutes and saves hours of argument later:

```text
Server: srv-erp01
Decision: Stay on-premises, Arc-enabled
Reason: Vendor does not support cloud before next major release
Managed by Arc: inventory, tags, policy, monitoring, updates
Not managed by Arc: hardware, backup, application licensing
Review date: 2027-06-30
```

The "Not managed by Arc" line is the one people skip, and it is the one that prevents the assumption that the server is now looked after in every way. After onboarding, verify that monitoring works by confirming that a recent heartbeat from the server reaches your Log Analytics workspace, and record the result in the same note. If a review date passes and the reason is no longer true, such as the vendor now supporting a cloud version, move the server to the migration plan.

### Common mistakes

- Promising Arc "gives us the cloud on-premises". It gives management, not elasticity.
- Forgetting the cost of services layered on top of Arc.
- Never reviewing hybrid decisions, so temporary exceptions become permanent.
- Leaving out backup and hardware support from the plan because Arc does not cover them.

### Key ideas

- Azure Local, Azure Stack Hub and AWS Outposts are hardware platforms for cloud-style operations on site. Arc manages machines you already own.
- Stay hybrid for data residency, latency, unsupported applications or recent hardware. Migrate for end-of-life hardware, lease endings or cloud benefits.
- Arc does not migrate, make anything highly available, back up, patch on its own or manage hardware, and it needs connectivity to Azure.
- Each hybrid server needs an owner, a documented reason and a review date.

### Key terms

- **Azure Local**: Azure-managed infrastructure running on hardware at your own site.
- **AWS Outposts**: AWS infrastructure installed in your data centre.
- **Decision note**: a short record of what was chosen, why, and when to revisit it.
- **Exit criteria**: the conditions under which a hybrid server moves to the cloud or is retired.
