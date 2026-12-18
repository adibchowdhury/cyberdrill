# Module 68: Microsoft Azure Fundamentals

Until now this path has covered servers you can walk up to. Most companies now also run workloads in the cloud, and **Microsoft Azure** is the cloud that sits closest to Windows, Active Directory and Microsoft 365. Azure is not magic: it is Microsoft's data centers, rented by the hour and managed through a portal, a command line and an API. Before you create a single virtual machine you need to know how Azure is organized, where things live, how its networks are laid out, who is allowed to do what, and how the bill is produced. Get these right on day one and the environment stays tidy as it grows. Get them wrong and you inherit a mess that is hard to untangle.

## Lesson 1: Subscriptions and resource groups

Azure organizes everything in layers. Knowing which layer a setting belongs to tells you what it affects.

### Key ideas
- A **tenant** is your organization's Microsoft Entra ID directory. It holds the users, groups and apps that sign in to Azure.
- A **subscription** is a billing and access boundary. Every resource lives in exactly one subscription, and the bill is produced per subscription. Companies often use separate subscriptions for production and non-production, or per department, so costs and permissions stay separate.
- **Management groups** sit above subscriptions and let you apply policy and access to many subscriptions at once.
- A **resource group** is a container for resources that share a lifecycle, such as everything for one application and environment. Every resource belongs to exactly one resource group.
- A **resource** is one thing you create: a virtual machine, a disk, a virtual network, a storage account.
- The layers form a tree: management groups, then subscriptions, then resource groups, then resources. Access and policy flow **down** the tree.
- Deleting a resource group deletes every resource inside it. That makes cleanup easy and mistakes expensive.
- Use a **naming convention** from the start so a resource's purpose is clear from its name. A common pattern is a short type prefix, a workload and an environment, such as `rg-prod` or `vnet-hub`.

### In practice
- Sign in and see which subscriptions you can use (Azure CLI):

```bash
az login
az account list --output table
az account set --subscription "<subscription name or ID>"
```

- Create one resource group per environment:

```bash
az group create --name rg-prod --location eastus
az group create --name rg-test --location eastus
```

- The same with the Az PowerShell module:

```powershell
Connect-AzAccount
New-AzResourceGroup -Name rg-test -Location eastus
Get-AzResourceGroup | Select-Object ResourceGroupName, Location
```

### Common mistakes
- Putting production and test resources in the same resource group, so one wrong deletion or one broad permission hits both.
- Working in the wrong subscription because several are available. Check `az account show` before you create anything.
- Using names like `test2` or `newvm` that say nothing about owner or purpose.
- Deleting a resource group to remove one resource, without checking what else is in it.

### Key terms
- **Tenant**: your organization's Entra ID directory.
- **Subscription**: the billing and access boundary for resources.
- **Management group**: a container for organizing subscriptions.
- **Resource group**: a container for related resources.
- **Resource**: a single Azure item such as a VM or a network.

## Lesson 2: Regions and resources

Azure runs in dozens of **regions** around the world. Where you put a resource affects speed, cost, availability and legal obligations.

### Key ideas
- A **region** is a geographic area containing one or more data centers, such as East US or West Europe. You choose a region when you create most resources.
- Pick a region by four things: **distance** to your users and other resources, **service availability** (not every service or VM size exists in every region), **price** (it varies by region) and **data residency** (some rules require data to stay in a country or area).
- Many regions offer **availability zones**: physically separate locations inside one region, each with its own power, cooling and networking. Spreading a workload across zones keeps it running if one zone fails. Not every region has zones.
- Most regions are also **paired** with another region in the same geography, which matters for disaster recovery planning.
- A resource group has a location, but it only stores the group's metadata. Resources inside it can be in other regions. Even so, keep a group and its resources together unless you have a reason not to, so it is clear where things are.
- Traffic between resources in different regions costs more and is slower than traffic inside one region. Keep tightly connected resources in the same region.
- Most resources are created with a **resource provider**, such as `Microsoft.Compute` or `Microsoft.Network`. A subscription must have the provider registered before you can create that kind of resource. Common ones are registered already.

### In practice
- List the regions available to your subscription:

```bash
az account list-locations --query "[].{Name:name, Display:displayName}" --output table
```

```powershell
Get-AzLocation | Select-Object Location, DisplayName
```

- See which VM sizes a region offers before you plan around one:

```bash
az vm list-sizes --location eastus --output table
```

- List everything in a resource group, with each resource's location:

```bash
az resource list --resource-group rg-prod --output table
```

### Common mistakes
- Choosing the region that happens to be the portal default, rather than the one closest to users and compliant with data rules.
- Assuming a service or VM size exists in every region, then finding out after the design is approved.
- Spreading a single application across several regions without a reason, and paying for the traffic between them.
- Assuming a resource group's location means everything inside it is in that region.

### Key terms
- **Region**: a geographic area with Azure data centers.
- **Availability zone**: a separate data center location within a region.
- **Region pair**: two regions in a geography that Azure links for recovery planning.
- **Data residency**: the rule that data must be stored in a particular place.
- **Resource provider**: the Azure service that creates and manages a kind of resource.

## Lesson 3: Virtual networks

An Azure **virtual network** (VNet) is your private network in the cloud. It works much like the networks you already know, with addresses, subnets and filtering rules, except that Azure runs the switches and routers.

### Key ideas
- A VNet lives in **one region and one subscription**. You give it an **address space** in CIDR notation, using private ranges, for example `10.100.0.0/16`.
- A VNet is divided into **subnets**, each a slice of the address space such as `10.100.1.0/24`. Resources like VMs get an address from their subnet. Subnets must not overlap inside a VNet.
- Azure **reserves five addresses** in every subnet (the first four and the last), so a `/24` has 251 usable addresses, not 254.
- Plan the address space before you build, and avoid ranges that overlap your on-premises network or other VNets. Overlapping ranges cannot be connected later without renumbering.
- A **network security group** (NSG) is a list of allow and deny rules for traffic, attached to a subnet or a network interface. Rules have a priority, and the lowest number is checked first. It works like a firewall you already understand.
- **VNet peering** connects two VNets so resources can talk privately across them. Peering is **not transitive**: if A is peered with B and B with C, A cannot reach C unless you peer them as well.
- A common layout is **hub and spoke**: a central hub VNet (for example `vnet-hub`) holds shared services, and application VNets peer with it. A **VPN gateway** or ExpressRoute connects the hub to the office network.
- Resources in a VNet can reach the internet outbound by default. Inbound traffic is blocked unless a public address and an NSG rule allow it.

### In practice
- Create a hub VNet with its first subnet:

```bash
az network vnet create --name vnet-hub --resource-group rg-prod \
    --address-prefixes 10.100.0.0/16 \
    --subnet-name snet-shared --subnet-prefixes 10.100.1.0/24
```

- Add a second subnet:

```bash
az network vnet subnet create --name snet-app --resource-group rg-prod \
    --vnet-name vnet-hub --address-prefixes 10.100.2.0/24
```

- The same with PowerShell:

```powershell
$subnets = @(
    New-AzVirtualNetworkSubnetConfig -Name snet-shared -AddressPrefix 10.100.1.0/24
    New-AzVirtualNetworkSubnetConfig -Name snet-app -AddressPrefix 10.100.2.0/24
)
New-AzVirtualNetwork -Name vnet-hub -ResourceGroupName rg-prod -Location eastus `
    -AddressPrefix 10.100.0.0/16 -Subnet $subnets
```

- Check the result:

```bash
az network vnet subnet list --resource-group rg-prod --vnet-name vnet-hub --output table
```

### Common mistakes
- Using a small address space such as a `/24` for a whole VNet, then running out of room.
- Picking the same range as the office network, which blocks connecting the two later.
- Expecting peering to pass traffic through a middle network.
- Opening a management port such as RDP (TCP 3389) to the whole internet in an NSG rule.

### Key terms
- **Virtual network (VNet)**: a private network in Azure.
- **Subnet**: a slice of a VNet's address space.
- **Network security group (NSG)**: a set of allow and deny rules for traffic.
- **Peering**: a private link between two VNets.
- **Hub and spoke**: a design with a central shared network and connected application networks.

## Lesson 4: Role-based access control

**Azure role-based access control** (Azure RBAC) decides who can do what to which Azure resources. It is how you apply least privilege in the cloud.

### Key ideas
- An RBAC assignment has three parts: a **security principal** (a user, group, service principal or managed identity), a **role definition** (a set of allowed actions) and a **scope** (where it applies).
- Scopes are the tree from Lesson 1: management group, subscription, resource group or a single resource. An assignment at a higher scope is **inherited** by everything below it.
- The four roles to know first: **Owner** (full access, including granting access to others), **Contributor** (create and manage resources, but cannot grant access), **Reader** (view only) and **User Access Administrator** (manage access only). Azure has many more built-in roles, such as Virtual Machine Contributor, that are narrower. A narrower role is usually the better choice.
- Apply **least privilege**: give the smallest role at the smallest scope that does the job. For example, give the IT admins Contributor on `rg-test`, not on the whole subscription.
- Assign roles to **groups**, not to individual people. Then adding or removing someone is a group membership change, and access is easy to review.
- Azure RBAC is separate from **Microsoft Entra roles**. Entra roles (such as Global Administrator) manage the directory, users and Microsoft 365. Azure roles manage Azure resources. A Global Administrator does not automatically have access to Azure resources.
- Keep Owner assignments few, and review them regularly.

### In practice
- Give a group Contributor on the test resource group only (use the group's object ID):

```bash
az role assignment create --assignee "<group object ID>" \
    --role "Contributor" --resource-group rg-test
```

```powershell
New-AzRoleAssignment -ObjectId "<group object ID>" `
    -RoleDefinitionName "Contributor" -ResourceGroupName rg-test
```

- Review who has access to a scope:

```bash
az role assignment list --resource-group rg-test --output table
```

- Look at the built-in roles:

```bash
az role definition list --query "[?roleType=='BuiltInRole'].roleName" --output tsv
```

### Common mistakes
- Making everyone an Owner or giving Contributor on the whole subscription because it is quick.
- Assigning roles to individual users, which turns every staff change into a search.
- Confusing Entra roles with Azure roles and wondering why an administrator cannot see a resource.
- Never reviewing assignments, so access from people who changed jobs stays in place.

### Key terms
- **Azure RBAC**: the system that grants access to Azure resources.
- **Role definition**: a named set of permitted actions.
- **Scope**: the level at which a role applies.
- **Inheritance**: access granted at a higher scope applying to everything below it.
- **Least privilege**: giving only the access a job needs.

## Lesson 5: Cost basics

Cloud services are billed as you use them, so a mistake shows up on the invoice rather than as an unused server in a rack. Controlling cost is part of running Azure properly.

### Key ideas
- Most resources are billed by usage: time running, storage used, data sent out. A VM that is running costs money whether or not anyone uses it.
- A VM's **compute** charge stops only when the VM is **deallocated** (stopped through Azure). Shutting Windows down from inside the operating system leaves the VM allocated and still billed. Disks and public IP addresses can keep costing money even when the VM is off.
- **Tags** are name and value pairs on resources, such as `CostCenter=1234` or `Owner=ITOps`. Cost reports can be filtered and grouped by tag, so tags tell you which team a bill belongs to. Tags are **not inherited** from the resource group automatically. Azure Policy can require tags or copy them.
- **Microsoft Cost Management** in the portal shows spending by subscription, resource group, resource or tag, and can forecast the month.
- A **budget** sets a spending amount for a scope and sends **alerts** at percentages you choose, for example 80% and 100%. A budget **alerts, but does not stop spending** by itself.
- Ways to pay less: delete or deallocate what you do not use, choose a smaller size, and use **reservations** or **savings plans** (a commitment to one or three years for a discount) for steady workloads. **Azure Advisor** gives cost suggestions, such as VMs that are barely used.
- Review costs on a schedule. Waiting for the end-of-month invoice is too late.

### In practice
- Tag a resource group for cost reporting:

```bash
az group update --name rg-test --tags CostCenter=1234 Environment=test
```

- Tag an existing resource without replacing its other tags, using PowerShell:

```powershell
$r = Get-AzResource -ResourceGroupName rg-test -Name vnet-test
Update-AzTag -ResourceId $r.ResourceId -Tag @{ CostCenter = "1234" } -Operation Merge
```

- Stop compute billing for a VM (deallocate, not just shut down):

```bash
az vm deallocate --resource-group rg-test --name vm-test01
```

- Create the budget in the portal under **Cost Management + Billing**, **Budgets**, choosing the scope, the amount and an alert at 80% with an email recipient.

### Common mistakes
- Believing a budget stops spending. It only warns.
- Shutting down a VM from within Windows and expecting the charge to stop.
- Leaving test resources running over weekends and holidays.
- Skipping tags, then being unable to say which team caused a cost jump.

### Key terms
- **Deallocate**: stop a VM so its compute charge ends.
- **Tag**: a name and value label on a resource.
- **Budget**: a spending threshold with alerts.
- **Reservation**: a one- or three-year commitment for a lower price.
- **Cost Management**: the Azure tool for viewing and analyzing spending.
