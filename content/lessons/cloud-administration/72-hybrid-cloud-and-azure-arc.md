# Module 72: Hybrid Cloud and Azure Arc

Not every server can move to the cloud, and some should not. This module teaches hybrid cloud: running part of an environment on-premises and part in the cloud, and managing both from one place. You will learn why companies stay hybrid, how Azure Arc projects on-premises servers into Azure, how to apply policy and monitoring to them, what hybrid networking and identity need, and how to decide between staying hybrid and migrating fully.

## Lesson 1: What hybrid cloud means

A **hybrid cloud** environment combines on-premises infrastructure (a server room, data centre or branch office) with public cloud services, managed as one estate.

### Key ideas
- Companies stay hybrid for real reasons: a legacy application that cannot be moved yet, hardware bought recently, data that must stay in a building or country, very low latency to factory equipment, or a migration that will take years.
- Hybrid is not the same as multi-cloud. Hybrid mixes on-premises with cloud. Multi-cloud uses more than one cloud provider.
- The problem hybrid creates is split management. On-premises servers have separate tools for inventory, patching, monitoring and security, and teams end up with two sets of rules.
- Three approaches exist. You can **extend the cloud's management** to on-premises machines (Azure Arc, AWS Systems Manager). You can **run cloud-style hardware** on-premises (Azure Local, Azure Stack Hub, AWS Outposts). Or you can connect networks and identity and keep management tools separate.
- Azure Arc is the first approach. The machines stay where they are and are represented in Azure as resources.

### In practice
- Before onboarding anything, list what is on-premises and why it stays:

```text
Server      OS               Role            Why it stays
srv-fs01    Windows Server   File server     Large local data, slow WAN
srv-erp01   Linux            Legacy ERP      Vendor does not support cloud
```

- Ask three questions per server: does it have outbound internet access, which operating system and version is it, and who owns it?

### Common mistakes
- Treating hybrid as a failed migration. For many workloads it is a deliberate, long-term design.
- Using "hybrid" and "multi-cloud" as if they meant the same thing.
- Leaving on-premises servers outside inventory, policy and security monitoring because "they are not in the cloud".

### Key terms
- **Hybrid cloud**: on-premises infrastructure and cloud services used together.
- **Multi-cloud**: using more than one cloud provider.
- **Control plane**: the management layer that configures and governs resources, as opposed to the workload running on them.
- **Data residency**: a requirement that data stays in a specific place or country.

## Lesson 2: Azure Arc

**Azure Arc** extends the Azure control plane to machines and services running outside Azure, so they appear as Azure resources you can tag, organise, govern and monitor.

### Key ideas
- An **Arc-enabled server** is a physical or virtual Windows or Linux machine, on-premises or in another cloud, with the **Azure Connected Machine agent** installed. In Azure it appears as a resource of type `Microsoft.HybridCompute/machines` in a resource group and subscription you choose.
- The agent makes outbound HTTPS connections (port 443) to Azure. No inbound firewall rule is needed. It can go through a proxy.
- Each Arc-enabled server gets a system-assigned managed identity, so extensions and policy can act on it without stored passwords.
- Arc also covers Kubernetes clusters, SQL Server instances, and VMs on VMware vSphere and other platforms. This module focuses on servers.
- Onboarding needs the right permissions. The built-in role **Azure Connected Machine Onboarding** lets an identity add machines without letting it manage everything else.
- Basic Arc resource management (inventory, tags, RBAC, Azure Policy assignment) has no extra charge. Services you attach, such as Microsoft Defender for Cloud plans or Azure Monitor data ingestion, are billed on their own pricing.
- AWS's equivalent idea is AWS Systems Manager **hybrid activations**: the SSM Agent registers an on-premises server as a managed node.

### In practice
- Register the resource providers once per subscription, then add the CLI extension:

```bash
az provider register --namespace Microsoft.HybridCompute
az provider register --namespace Microsoft.GuestConfiguration
az provider register --namespace Microsoft.HybridConnectivity
az extension add --name connectedmachine
```

- In the Azure portal, open **Azure Arc > Machines > Add/Create > Add a machine** and generate an onboarding script. Run it on the server from an elevated PowerShell prompt (Windows) or as root (Linux). The key step it performs is:

```powershell
azcmagent connect --resource-group "rg-onprem" --tenant-id "<tenant-id>" --subscription-id "<subscription-id>" --location "westeurope" --cloud "AzureCloud"
```

- On the server, check the agent. Back in Azure, list the machines:

```powershell
azcmagent show
azcmagent check
```

```bash
az connectedmachine list --resource-group rg-onprem --output table
```

- For many servers, use a service principal with the onboarding role rather than signing in interactively on each one.

### Common mistakes
- Blocking outbound access to Azure endpoints and wondering why `azcmagent connect` fails. `azcmagent check` tests connectivity.
- Putting every server in one resource group with no tags, so nobody knows which team owns what.
- Using a high-privilege account for onboarding scripts instead of the onboarding role.
- Believing Arc moves or copies the workload. The server keeps running where it is.

### Key terms
- **Azure Arc**: the Azure service that projects non-Azure resources into Azure for management.
- **Connected Machine agent**: the agent (`azcmagent`) that connects a server to Azure Arc.
- **Arc-enabled server**: a non-Azure machine represented as an Azure resource.
- **Hybrid activation**: the AWS Systems Manager method for registering on-premises servers.

## Lesson 3: Governing on-premises servers

Once servers are Arc-enabled, the same governance tools used for Azure resources apply to them.

### Key ideas
- **Tags and resource groups** work as for any resource: organise by site, owner, environment and cost centre.
- **Azure RBAC** controls who can view or change the Arc resource. It does not replace local administrator rights on the server itself.
- **Azure Policy** can assign rules to Arc-enabled servers at the resource group, subscription or management group scope. Resource-level rules, such as requiring an `owner` tag, work as they do in Azure.
- **Azure Machine Configuration** (formerly Guest Configuration) lets policy audit settings inside the operating system, such as security baselines. This is the extension that checks the machine itself, not only its Azure resource.
- **Extensions** install more capability on the server through the agent. Examples are the Azure Monitor Agent, Microsoft Defender for Servers components and a custom script.
- **Azure Monitor** collects logs and metrics from the server into a Log Analytics workspace, using a **data collection rule** to say what to gather.
- **Azure Update Manager** can assess and schedule patching for Arc-enabled servers.
- Extensions and policy need the agent to be connected. If a server is offline it keeps running, but it stops reporting and no new management changes reach it until it reconnects.

### In practice
- Tag a machine with its site and owner, then assign a built-in policy to the resource group. Find the built-in definition by name instead of guessing its ID:

```bash
az tag update --resource-id $(az connectedmachine show --name srv-fs01 --resource-group rg-onprem --query id -o tsv) --operation Merge --tags site=Leeds owner=it-ops

az policy definition list --query "[?displayName=='Require a tag on resources'].name" -o tsv
az policy assignment create --name require-owner-tag --display-name "Require owner tag" --policy <definition-name> --params '{"tagName":{"value":"owner"}}' --resource-group rg-onprem
```

- Check compliance after the evaluation cycle (this can take some time):

```bash
az policy state list --resource-group rg-onprem --query "[].{resource:resourceId, state:complianceState}" --output table
```

- Install the Azure Monitor Agent from the portal under the machine's **Extensions** blade, and associate a data collection rule so data actually flows.

### Common mistakes
- Installing the monitoring extension but never creating a data collection rule, so no data arrives.
- Assigning a Deny policy to a resource group that already has servers and not realising existing ones only become non-compliant.
- Forgetting that policy and extensions fail silently for servers that have lost connectivity.
- Collecting every log from every server and getting a surprising Log Analytics bill.

### Key terms
- **Azure Machine Configuration**: policy-based auditing and configuration of settings inside a machine.
- **Extension**: an add-on installed on an Arc-enabled server through the agent.
- **Log Analytics workspace**: the store where Azure Monitor keeps log data.
- **Data collection rule**: a definition of what data an agent collects and where it sends it.

## Lesson 4: Hybrid networking and identity

Hybrid environments depend on private connectivity and on identities that work in both places.

### Key ideas
- A **site-to-site VPN** joins an on-premises network to an Azure virtual network over the internet using an encrypted tunnel. **ExpressRoute** is a private circuit from a connectivity provider that does not cross the public internet. AWS equivalents are Site-to-Site VPN and Direct Connect.
- Address ranges must not overlap. If the office uses 10.10.0.0/16, the Azure virtual network cannot also use it.
- A hub-and-spoke design places the VPN or ExpressRoute gateway in a hub virtual network, with workload networks peered to it.
- Arc itself does not need a VPN: the agent only needs outbound HTTPS. A VPN or ExpressRoute is for workloads that talk to Azure resources over private addresses. Azure Private Link and the Arc gateway can reduce the endpoints you must allow.
- For identity, many organisations keep Active Directory Domain Services on-premises and synchronise users to **Microsoft Entra ID** with Microsoft Entra Connect or Cloud Sync. Users then have one account for both worlds.
- Machine identity is separate from user identity. Arc gives each server a managed identity for Azure access. Domain-joined servers still use Active Directory for sign-in.
- Plan DNS for hybrid: Azure resources must resolve on-premises names and the reverse, usually with conditional forwarding or Azure DNS Private Resolver.

### In practice
- Check on the server that it can reach Azure over HTTPS, and look at the agent's connection state:

```powershell
azcmagent check --location westeurope
azcmagent show
```

- Compare address plans before connecting networks:

```text
On-premises LAN:       10.10.0.0/16
Azure hub VNet:        10.20.0.0/16
Azure spoke VNet:      10.21.0.0/16
```

- Test name resolution across the link:

```powershell
Resolve-DnsName srv-fs01.contoso.local
Test-NetConnection 10.20.0.4 -Port 443
```

### Common mistakes
- Overlapping address ranges that are only discovered after the VPN is built.
- Assuming a VPN is required for Arc, or that Arc replaces a VPN for application traffic.
- Syncing every account, including service and admin accounts, to the cloud without a plan.
- Ignoring DNS until applications fail to find each other.

### Key terms
- **Site-to-site VPN**: an encrypted tunnel between two networks over the internet.
- **ExpressRoute**: a private connection from on-premises to Azure through a provider.
- **Microsoft Entra Connect**: a tool that synchronises on-premises Active Directory identities to Entra ID.
- **Hub-and-spoke**: a network layout with shared services in a central hub.

## Lesson 5: Choosing between hybrid and full migration

The goal is a decision you can justify to the person paying for it, not a preference for the cloud.

### Key ideas
- **Azure Local** (formerly Azure Stack HCI) runs virtual machines and containers on hardware in your own site, managed through Azure. **Azure Stack Hub** is a larger on-premises Azure-like environment. **AWS Outposts** puts AWS-managed racks or servers in your data centre. Use them when workloads must stay local but you want cloud-style operations.
- Arc and these platforms are different: Arc manages machines you already own, while Outposts and Azure Local are hardware platforms you buy or rent.
- Stay hybrid when: data residency or latency forces it, the application is unsupported in the cloud, or hardware is not yet depreciated. Migrate fully when hardware is ending its life, the data centre lease expires, or the workload would benefit from cloud services.
- Arc does **not** migrate a workload, make a server highly available, replace a backup, patch the server by itself without Update Manager configured, or manage the physical hardware. It also depends on connectivity to Azure for management actions.
- A hybrid design still needs an owner, a review date and a rule for when each server is reconsidered.

### In practice
- Write a one-page decision note for each server:

```text
Server: srv-erp01
Decision: Stay on-premises, Arc-enabled
Reason: Vendor does not support cloud before next major release
Managed by Arc: inventory, tags, policy, monitoring, updates
Not managed by Arc: hardware, backup, application licensing
Review date: 2027-06-30
```

- Verify monitoring is working after onboarding by confirming that a recent heartbeat reaches your workspace, and record the result in your configuration note.

### Common mistakes
- Promising Arc "gives us the cloud on-premises". It gives management, not elasticity.
- Forgetting the cost of services layered on top of Arc.
- Never reviewing hybrid decisions, so temporary exceptions become permanent.
- Leaving out backup and hardware support from the plan because Arc does not cover them.

### Key terms
- **Azure Local**: Azure-managed infrastructure running on hardware at your own site.
- **AWS Outposts**: AWS infrastructure installed in your data centre.
- **Decision note**: a short record of what was chosen, why, and when to revisit it.
- **Exit criteria**: the conditions under which a hybrid server moves to the cloud or is retired.
