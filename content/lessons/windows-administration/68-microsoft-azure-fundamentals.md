# Module 68: Microsoft Azure Fundamentals

Until now this path has covered servers you can walk up to. Most companies now also run workloads in the cloud, and **Microsoft Azure** is the cloud that sits closest to Windows, Active Directory and Microsoft 365. Azure is not magic: it is Microsoft's data centers, rented by the hour and managed through a portal, a command line and an API. Before you create a single virtual machine you need to know how Azure is organized, where things live, how its networks are laid out, who is allowed to do what, and how the bill is produced. Get these right on day one and the environment stays tidy as it grows. Get them wrong and you inherit a mess that is hard to untangle.

## Lesson 1: Subscriptions and resource groups

Imagine Fabrikam Logistics, a company with a payroll application, a customer website and a handful of test servers, all about to move to Azure. Within a month there will be a few hundred separate things in Azure: virtual machines, disks, networks, databases. Somebody has to answer simple questions about them. Which ones belong to payroll? Who pays for the website? Can a contractor look at the test servers without touching production? Azure answers these questions with a set of nested containers. By the end of this lesson you will know what each container is, which questions it answers, and how to build a layout for Fabrikam that you will not regret later.

### The layers, from your company down to one disk

Start at the top. When your organization signs up for Azure or Microsoft 365, it gets a **tenant**, which is a dedicated copy of Microsoft Entra ID (the directory service formerly called Azure Active Directory). The tenant holds the people, groups and applications that are allowed to sign in. You can think of it as the company's identity office: it does not hold servers, but it decides who exists. A company normally has one tenant.

Inside a tenant you create **subscriptions**. A subscription is an agreement to use Azure, and it matters for two reasons. It is the unit that gets a bill, so all the spending of everything inside it is added up together. It is also a boundary for access and limits, so a person given rights on one subscription has no rights on another unless you grant them. Fabrikam might start with two subscriptions, one for production and one for everything else, so that a developer experimenting with large virtual machines cannot accidentally run up the production budget.

Inside a subscription you create **resource groups**, and inside those live the **resources**. A resource is any single thing Azure runs for you: a virtual machine, a disk, a virtual network, a storage account. Every resource lives in exactly one resource group, and every resource group lives in exactly one subscription. Above all of these, **management groups** can collect many subscriptions into folders, so that a company with thirty subscriptions can apply one rule to all of them at once. A small company can ignore management groups at first.

The result is a tree: management groups, then subscriptions, then resource groups, then resources. The most useful fact about this tree is that settings flow downward. A rule or permission applied to a subscription applies to every resource group and resource beneath it. A rule applied to one resource group affects only what is inside that group. Whenever you wonder how widely a setting reaches, ask which level of the tree it was applied at.

### What belongs in one resource group

The resource group is the container you will work with most, so the way you divide things into groups matters. Microsoft's guidance is that resources in a group should share a **lifecycle**: they are created together, updated together and eventually deleted together. For the payroll application, the virtual machines, their disks, their network interfaces and the database all belong to payroll and will all disappear on the day payroll is retired. Putting them in one group called `rg-payroll-prod` means you can see the whole application in one list, give its owners access in one step, and read its cost in one line of a report.

Two other rules are worth knowing. A resource can still talk to resources in other groups, so a website in one group can use a database in another. And a resource group is not a network boundary: putting two virtual machines in the same group does not let them reach each other. Grouping is for management only.

Resource groups also give you a quick way to clean up, and it cuts both ways. Deleting a resource group deletes every resource inside it, which makes it easy to throw away a whole finished test environment. It also means that deleting a group to remove one unwanted resource can destroy a server nobody remembered was there. Before deleting a group, list what is in it.

A resource group has a location, but this is easy to misread. The location only says where Azure stores the group's *metadata*, the records about what is in it. The resources inside can be in other regions. For tidiness, put a group and its resources in the same region unless there is a reason not to. Regions are the subject of the next lesson.

### Names and tags make the layout readable

Azure lets you pick almost any name, and a name like `newvm` or `test2` looks fine on the day you create it. Six months later nobody knows who owns it or whether it can be deleted. A **naming convention** fixes this by agreeing, once, on a pattern. A common one is a short prefix for the type of resource, then the workload, then the environment, then optionally the region: `rg-payroll-prod`, `vnet-hub-eastus`, `vm-payroll-web01`. With a convention in place, a name tells you what a resource is and where it belongs before you open it. Some resources have strict rules about which characters and lengths are allowed, and a few, such as storage accounts, need a name that is unique across all of Azure, so check the limits when you write the convention.

Names are fixed once a resource exists, so the labels you may want to change later are better kept in **tags**. A tag is a pair of a name and a value attached to a resource or group, such as `Owner=ITOps` or `CostCenter=1234`. Tags do not change how a resource behaves. Their job is to let people and reports filter and group, which you will use in the cost lesson. One point surprises many beginners: tags you put on a resource group are not copied to the resources inside it. Each resource needs its own tags, and Azure Policy, a service that enforces rules across a subscription, can require or apply them for you.

### Choosing a layout for Fabrikam

Put the pieces together. Fabrikam creates one subscription for production and one for non-production. Inside production it creates a resource group per application and environment: `rg-payroll-prod`, `rg-web-prod`, and a shared one for networking called `rg-network-prod`. Test and development resources go into `rg-payroll-test` and similar groups in the other subscription. Every group gets an `Owner` and a `CostCenter` tag. With this in place, giving the payroll team access to only their production group, reading the cost of the website, or deleting a finished test environment are each a single, safe action.

Before creating anything, you also need to know which subscription you are working in, because the command line acts on one subscription at a time. The commands below sign in, list the subscriptions available to you and pick one.

### In practice

Sign in and see which subscriptions you can use (Azure CLI). `az login` opens a browser window for sign-in, and `az account list` shows the subscriptions your account can see. The `--output table` option prints a readable table instead of JSON:

```bash
az login
az account list --output table
az account set --subscription "<subscription name or ID>"
az account show --output table
```

Create one resource group per environment. `--location` is where the group's metadata is stored:

```bash
az group create --name rg-payroll-prod --location eastus
az group create --name rg-payroll-test --location eastus
```

The same with the Az PowerShell module:

```powershell
Connect-AzAccount
New-AzResourceGroup -Name rg-payroll-test -Location eastus -Tag @{ Owner = "ITOps"; CostCenter = "1234" }
Get-AzResourceGroup | Select-Object ResourceGroupName, Location
```

Before deleting a group, list what is inside it so you know what will go:

```bash
az resource list --resource-group rg-payroll-test --output table
```

### Common mistakes

- Putting production and test resources in the same resource group, so one wrong deletion or one broad permission hits both.
- Working in the wrong subscription because several are available. Check `az account show` before you create anything.
- Using names like `test2` or `newvm` that say nothing about owner or purpose.
- Deleting a resource group to remove one resource, without checking what else is in it.
- Tagging only the resource group and assuming the resources inside carry the tags too.

### Key ideas

- The tree is management groups, then subscriptions, then resource groups, then resources, and settings flow down it.
- A subscription is the unit of billing and a boundary for access; a tenant is the Entra ID directory behind it.
- A resource group holds resources that share a lifecycle, and deleting it deletes everything inside.
- A naming convention and tags make the layout readable, and tags are not inherited.

### Key terms

- **Tenant**: your organization's Microsoft Entra ID directory.
- **Subscription**: the billing and access boundary for resources.
- **Management group**: a container for organizing subscriptions.
- **Resource group**: a container for related resources.
- **Resource**: a single Azure item such as a VM or a network.
- **Tag**: a name and value label attached to a resource or group.

## Lesson 2: Regions and resources

Fabrikam's customers are in Chicago and Frankfurt, its payroll data may not leave the European Union, and its finance team wants to know why the same virtual machine costs a different amount in two places. All three are about **location**. When you create most Azure resources you must choose where they run, and the choice affects speed, price, resilience and legal compliance. This lesson explains what a region is, how Azure protects against failures inside and between regions, and how to choose.

### What a region is

Azure's computers are not in one place. Microsoft operates data centers around the world and groups them into **regions**, such as East US, West Europe or Japan East. A region is a geographic area that contains at least one data center, and often several, connected by a fast network. When you create a virtual machine you choose its region, and from then on it runs there. Resources in different regions are independent of each other: a problem in one region does not automatically affect another.

A region is also where your data sits. Azure stores a resource's data in the region you chose, and for many services it does not move it elsewhere unless you set up copying. That is why regions matter for the law. Some rules require that certain data stay inside a country or a bloc such as the European Union, and the region you choose is how you meet them. The word for this is **data residency**.

### How to choose a region

Four things decide the choice, and in practice you weigh them against each other.

**Distance.** Data travels fast but not instantly, and every extra thousand kilometers adds delay. Put resources near the users who use them and near the other resources they talk to. For Fabrikam's Chicago customers, a US region in the middle of the country is a better fit than one in Asia.

**Availability of the service.** Not every region offers every service or every virtual machine size, and new features often reach some regions first. Check before you commit to a design. A plan that depends on a particular VM size is wasted if the region you chose does not have it.

**Price.** The same resource can cost different amounts in different regions. For a small environment the difference is small, but for a large one it adds up, so cost is a legitimate reason to choose between two regions that are otherwise equal.

**Compliance and residency.** If the rules say the payroll data stays in the European Union, that narrows the choice before the other three are considered.

Traffic also has a cost. Data sent between regions is charged and slower than traffic inside a region, so resources that talk to each other all day, such as a web server and its database, should be in the same region.

### Surviving a failure: zones and region pairs

Real data centers fail. Power is lost, a cooling system breaks, a network cable is cut. Azure gives you two tools to survive this, at two different scales.

The first is the **availability zone**. In regions that support them, a region is divided into several zones, and each zone is one or more separate data centers with its own power, cooling and network. They are physically separate but close enough to be connected by a fast, low-delay link. If you run two copies of a virtual machine in different zones and a fire disables one zone, the other keeps serving users. Zones therefore protect you against the failure of a single data center. Not all regions have them, so check the list when you plan.

The second is the **region pair**. Many regions are linked with a second region in the same part of the world, such as East US and West US. Pairing is about large-scale disasters that could take out a whole region, and it is the starting point for planning disaster recovery. Some regions have no pair at all, and having one does not mean your data is copied there, so do not assume a service is automatically replicated to the paired region. Anything you want to survive the loss of a region you have to set up yourself, for instance by replicating a backup to the second region.

### Resource providers

Behind every kind of resource is a **resource provider**, the Azure service that creates and manages it. Virtual machines belong to `Microsoft.Compute`, virtual networks to `Microsoft.Network` and storage accounts to `Microsoft.Storage`. A subscription has to have a provider registered before you can create that kind of resource in it. The common ones are registered automatically, so you usually notice providers only when you meet an error saying that a subscription is not registered for a resource type. Registering one is a short command or a single click, and it needs permission to register providers in that subscription.

### Putting it together for Fabrikam

Fabrikam picks Central US for the customer-facing website, because it is close to the Chicago customers and offers the VM sizes the team wants. It picks West Europe for payroll, because of the residency rule, and it checks that availability zones exist there before it designs a two-zone pair of servers. Each resource group goes in the same region as the resources it contains. The finance team's question about price is answered by looking at the price of the same VM size in each candidate region before the decision is made, not after.

### In practice

List the regions your subscription can use, so you can spell a location correctly. `--query` filters the JSON with a JMESPath expression, and the table shows each region's short name (the one you type) and its display name:

```bash
az account list-locations --query "[].{Name:name, Display:displayName}" --output table
```

```powershell
Get-AzLocation | Select-Object Location, DisplayName
```

See which VM sizes a region offers before you plan around one:

```bash
az vm list-sizes --location eastus --output table
```

List everything in a resource group, with each resource's location, to confirm nothing ended up in the wrong region:

```bash
az resource list --resource-group rg-payroll-prod --query "[].{Name:name, Type:type, Location:location}" --output table
```

Check which resource providers are registered, and register one that is missing:

```bash
az provider list --query "[?registrationState=='Registered'].namespace" --output tsv
az provider register --namespace Microsoft.Compute
```

### Common mistakes

- Choosing the region that happens to be the portal default, rather than the one closest to users and compliant with data rules.
- Assuming a service or VM size exists in every region, then finding out after the design is approved.
- Spreading a single application across several regions without a reason, and paying for the traffic between them.
- Assuming a resource group's location means everything inside it is in that region.
- Assuming a region pair copies your data automatically.

### Key ideas

- A region is a geographic area with Azure data centers, and you choose one for most resources.
- Choose by distance, service availability, price and data residency.
- Availability zones protect against the loss of one data center; region pairs are for planning around the loss of a whole region.
- Resource providers create each kind of resource, and a subscription must have the provider registered.

### Key terms

- **Region**: a geographic area with Azure data centers.
- **Availability zone**: a separate data center location within a region.
- **Region pair**: two regions in a geography that Azure links for recovery planning.
- **Data residency**: the rule that data must be stored in a particular place.
- **Resource provider**: the Azure service that creates and manages a kind of resource.

## Lesson 3: Virtual networks

A virtual machine with no network is a computer in a sealed room. It needs an address, a way to reach its neighbors, and rules about who may reach it. In your own office, switches, routers and firewalls provide this. In Azure there is no cable to plug in, so Microsoft gives you a software version: the **virtual network**, or VNet. It is your own private network inside Azure, and the concepts you already know from earlier modules, such as IP addresses, subnets and firewall rules, carry over directly. This lesson shows how to lay one out, how to control traffic with security groups, and how to link networks together.

### What a virtual network is

A VNet is a private network that exists in one region and one subscription. When you create it you give it an **address space**, a range of private IP addresses written in CIDR notation, for example `10.100.0.0/16`. The `/16` means the first 16 bits are fixed, which leaves room for 65,536 addresses. Use the private ranges, `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`, as you would on-premises.

You then divide the address space into **subnets**, which are smaller slices such as `10.100.1.0/24` for shared services and `10.100.2.0/24` for the application servers. A virtual machine is connected to a subnet and takes an address from it. Subnets in one VNet cannot overlap each other. Splitting into subnets lets you treat different groups differently, for example by allowing the web subnet to receive traffic from the internet while the database subnet cannot.

One detail catches people out when they count addresses. Azure keeps **five addresses in every subnet** for itself: the first four (the network address, the default gateway and two used for Azure DNS) and the last one (the broadcast address). A `/24` has 256 addresses, so 251 are usable, not 254. For a very small subnet the difference matters.

### Plan the address space before you build

The address space is the one part of a VNet that is painful to change. If you give a VNet a small range and fill it, you must add a new range or move everything. If you give it a range that overlaps your office network, or another VNet, you will not be able to connect them later without renumbering, because two networks that both claim `10.0.0.0/16` cannot route traffic to each other. So before building, write down the ranges already in use on-premises and in other Azure networks, and pick a range for each new VNet that is unique and big enough for future growth. Fabrikam's office uses `10.10.0.0/16`, so its Azure hub takes `10.100.0.0/16` and its application networks take `10.101.0.0/16`, `10.102.0.0/16` and so on.

### Controlling traffic with network security groups

A **network security group**, or NSG, is a list of allow and deny rules for network traffic. You attach it to a subnet (so it protects everything in the subnet) or to a single network interface. Each rule states a direction (inbound or outbound), a source, a destination, a port, a protocol, an action (allow or deny) and a **priority** between 100 and 4096. Azure checks the rules in order of priority, lowest number first, and stops at the first rule that matches. A rule numbered 100 is therefore checked before a rule numbered 200, and if both match, the first one wins.

Every NSG also comes with default rules at very high numbers that you cannot delete, but that your own rules can override because yours have lower numbers. The defaults allow traffic between resources in the same VNet, allow outbound traffic to the internet, and deny all other inbound traffic. So by default, a VM cannot be reached from the internet at all. To let people in, you add an allow rule for the specific port you need, and you restrict its source whenever you can.

The classic mistake is opening **RDP**, the Remote Desktop Protocol on TCP port 3389, to the whole internet because it is the quick way to get to a new server. Automated scanners find open RDP ports within minutes and begin guessing passwords. A safer design lets administrators connect through the hub network, a VPN or Azure Bastion, a managed service that provides remote access without exposing port 3389.

### Connecting networks: peering and the hub

Two VNets are separate networks even in the same subscription. **VNet peering** joins two of them so that resources can reach each other over Microsoft's private network, with the low delay of a single network. Peering works in both directions only if you create it from each side, and Azure's tools may create both halves for you.

Peering is **not transitive**. If the hub is peered with network A and with network B, A and B still cannot talk to each other through the hub. They need either their own peering or a device in the hub, such as a firewall, that forwards the traffic.

This leads to the usual layout called **hub and spoke**. The hub VNet holds what everyone shares: the connection to the office, a firewall, and domain controllers. Each application gets its own spoke VNet, peered with the hub. The office is connected to the hub with a **VPN gateway**, which carries encrypted traffic over the internet, or with **ExpressRoute**, a private line from a provider. Only one connection to the office is needed, instead of one per application.

### Outbound access to the internet has changed

Older Azure documentation says that VMs can reach the internet by default. That used to be true through a mechanism called default outbound access, and it still holds for virtual networks that already exist. Microsoft is retiring it, though: for the API released after March 31, 2026, new virtual networks default to **private subnets**, and VMs in them need an explicit outbound method, such as a NAT gateway or a firewall, to reach the internet. When a new VM in a new subnet cannot download updates, this is the first thing to check.

### In practice

Create a hub VNet with its first subnet. `--address-prefixes` is the VNet range and `--subnet-prefixes` the first subnet:

```bash
az network vnet create --name vnet-hub --resource-group rg-network-prod \
    --address-prefixes 10.100.0.0/16 \
    --subnet-name snet-shared --subnet-prefixes 10.100.1.0/24
```

Add a second subnet:

```bash
az network vnet subnet create --name snet-app --resource-group rg-network-prod \
    --vnet-name vnet-hub --address-prefixes 10.100.2.0/24
```

The same with PowerShell:

```powershell
$subnets = @(
    New-AzVirtualNetworkSubnetConfig -Name snet-shared -AddressPrefix 10.100.1.0/24
    New-AzVirtualNetworkSubnetConfig -Name snet-app -AddressPrefix 10.100.2.0/24
)
New-AzVirtualNetwork -Name vnet-hub -ResourceGroupName rg-network-prod -Location eastus `
    -AddressPrefix 10.100.0.0/16 -Subnet $subnets
```

Create an NSG and allow HTTPS in from the internet to the web subnet, with a low priority number so it is checked early:

```bash
az network nsg create --name nsg-web --resource-group rg-network-prod
az network nsg rule create --nsg-name nsg-web --resource-group rg-network-prod \
    --name Allow-HTTPS-In --priority 200 --direction Inbound --access Allow \
    --protocol Tcp --source-address-prefixes Internet \
    --destination-address-prefixes '*' --destination-port-ranges 443
```

Peer the hub with an application network. The command is run once for each direction:

```bash
az network vnet peering create --name hub-to-payroll --resource-group rg-network-prod \
    --vnet-name vnet-hub --remote-vnet <payroll VNet resource ID> --allow-vnet-access
```

Check the result:

```bash
az network vnet subnet list --resource-group rg-network-prod --vnet-name vnet-hub --output table
```

### Common mistakes

- Using a small address space such as a `/24` for a whole VNet, then running out of room.
- Picking the same range as the office network, which blocks connecting the two later.
- Expecting peering to pass traffic through a middle network.
- Opening a management port such as RDP (TCP 3389) to the whole internet in an NSG rule.
- Assuming a new VM can reach the internet without checking how outbound access is provided.

### Key ideas

- A VNet is a private network in one region, divided into subnets, with five addresses per subnet reserved by Azure.
- Plan the address space first, avoiding overlap with on-premises and other VNets.
- An NSG applies rules in priority order, and the default rules block inbound internet traffic.
- Peering is private and not transitive, and hub and spoke is the standard layout.

### Key terms

- **Virtual network (VNet)**: a private network in Azure.
- **Subnet**: a slice of a VNet's address space.
- **Network security group (NSG)**: a set of allow and deny rules for traffic.
- **Peering**: a private link between two VNets.
- **Hub and spoke**: a design with a central shared network and connected application networks.
- **VPN gateway**: a service that carries encrypted traffic between a VNet and another network over the internet.

## Lesson 4: Role-based access control

Once Fabrikam's subscriptions are built, the next question is who may do what in them. The payroll developers need to restart their own servers. The help desk needs to look at things and change nothing. A contractor should see one test group and nothing else. Handing everyone the administrator password would make all of this work and would be a disaster waiting to happen, because one mistaken click or one stolen password would then reach everything. **Azure role-based access control**, or Azure RBAC, solves the problem by granting each person exactly the access their job needs, at exactly the level of the tree where it is needed. This lesson explains how a grant is built, which roles to know, and the rules that keep access under control.

### What a role assignment is made of

Every grant in Azure RBAC is a **role assignment**, and it has three parts. Read them as a sentence: "this who may do this what, over this where."

The "who" is the **security principal**: a user, a group, a **service principal** (an identity for an application) or a **managed identity** (an identity Azure manages for a resource, so that programs need no stored password). The "what" is the **role definition**, a named collection of allowed actions. The "where" is the **scope**, the part of the Azure tree the grant applies to: a management group, a subscription, a resource group or a single resource.

Scope uses the tree you met in the first lesson, and the same downward flow applies. A role assigned at a subscription is **inherited** by every resource group and resource inside it. A role assigned on one resource group applies only to what is inside that group. This is why the scope you pick matters as much as the role.

### The roles to know first

Azure has hundreds of built-in roles, and you can also write your own. Four are the foundation.

| Role | What it allows |
| --- | --- |
| Owner | Everything, including giving access to others |
| Contributor | Create and manage all resources, but not give access to others |
| Reader | View resources and change nothing |
| User Access Administrator | Manage who has access, and nothing else |

The difference between Owner and Contributor is the ability to grant access. A Contributor can build and delete virtual machines but cannot make anyone else an administrator. This is why Contributor is the usual choice for people who build things and Owner should be rare.

In practice you will often pick something narrower. Virtual Machine Contributor can manage VMs but not the virtual network they use. Network Contributor can manage networks but not VMs. Storage Blob Data Reader can read stored files and nothing else. When a built-in role fits the job closely, it is better than a broad one, because it limits what a mistake or a stolen account can do.

### Least privilege in practice

The principle that guides all of this is **least privilege**: give the smallest role, at the smallest scope, that lets the person do their job. Suppose the payroll team needs to manage their test servers. The smallest sensible grant is Contributor on `rg-payroll-test`, not Contributor on the subscription. With the narrow grant, a mistake in the test group cannot touch production; with the broad one, it can.

Assign roles to **groups**, not to individuals. If payroll developers are in a group called `grp-payroll-devs`, you assign the role once to the group. When a new developer arrives you add them to the group, and when someone leaves you remove them, and you never have to hunt for individual assignments scattered across the subscription. It also makes an access review simple, because you can read the list of groups.

Keep **Owner** assignments to a small number of people, and review them. People change jobs, and permissions granted for an old project often stay in place long after they are needed. A regular review of who has what, particularly at the subscription scope, finds this drift.

### Azure roles and Entra roles are different

A common source of confusion is that two role systems exist. **Azure roles**, the subject of this lesson, control Azure resources such as virtual machines and networks. **Microsoft Entra roles** control the directory itself and Microsoft 365: creating users, resetting passwords, managing licenses. Global Administrator is an Entra role. It does not automatically give access to Azure subscriptions, and Owner on a subscription does not let you create users. If an administrator who runs the whole Microsoft 365 tenant cannot see a resource in Azure, this is usually the reason. A Global Administrator can raise their own access to manage all subscriptions, but it is a deliberate, recorded step and not the starting position.

### Checking and reviewing access

Two habits keep RBAC healthy. First, before assuming a permission problem is a bug, check what the person has: list the role assignments at the scope in question and remember that inherited assignments from higher scopes count too. Second, review assignments on a schedule, and remove the ones nobody can explain. Both of these are done with a single command, shown below. When you review, ask three questions of each assignment: does this person still do the job that needed it, is the role the narrowest that fits, and is the scope as small as it can be? An assignment that fails any of the three should be narrowed or removed.

### In practice

Give a group Contributor on the test resource group only. The assignee is the group's object ID, which you find in Entra ID:

```bash
az role assignment create --assignee "<group object ID>" \
    --role "Contributor" --resource-group rg-payroll-test
```

```powershell
New-AzRoleAssignment -ObjectId "<group object ID>" `
    -RoleDefinitionName "Contributor" -ResourceGroupName rg-payroll-test
```

Review who has access to a scope. Adding `--include-inherited` also shows grants that arrive from the subscription above:

```bash
az role assignment list --resource-group rg-payroll-test --include-inherited --output table
```

Look at the built-in roles to find a narrower one than Contributor:

```bash
az role definition list --query "[?roleType=='BuiltInRole'].roleName" --output tsv
```

Remove an assignment that is no longer needed:

```bash
az role assignment delete --assignee "<group object ID>" --role "Contributor" --resource-group rg-payroll-test
```

### Common mistakes

- Making everyone an Owner or giving Contributor on the whole subscription because it is quick.
- Assigning roles to individual users, which turns every staff change into a search.
- Confusing Entra roles with Azure roles and wondering why an administrator cannot see a resource.
- Never reviewing assignments, so access from people who changed jobs stays in place.
- Forgetting that a role at the subscription is inherited by every group below it.

### Key ideas

- A role assignment is a principal, a role and a scope, and it flows down the tree.
- Owner, Contributor, Reader and User Access Administrator are the foundation; narrower built-in roles are often better.
- Least privilege means the smallest role at the smallest scope, assigned to groups.
- Azure roles manage resources, and Entra roles manage the directory and Microsoft 365.

### Key terms

- **Azure RBAC**: the system that grants access to Azure resources.
- **Role definition**: a named set of permitted actions.
- **Scope**: the level at which a role applies.
- **Inheritance**: access granted at a higher scope applying to everything below it.
- **Least privilege**: giving only the access a job needs.
- **Security principal**: a user, group, service principal or managed identity that can be given a role.

## Lesson 5: Cost basics

In a data center, a mistake shows up as a server that sits idle in a rack. In Azure, the same mistake shows up as a line on an invoice, and it keeps growing for as long as it runs. A developer who leaves four large virtual machines running over a long weekend, or a test environment nobody remembered, can cost more than a small server. Controlling cost is therefore a core administrator skill, not a finance chore. This lesson explains what you are charged for, why switching a VM off is not always enough, how to find out who is spending, and how to be warned before the bill is a surprise.

### What you are billed for

Azure charges for usage, and the unit depends on the resource. A running virtual machine is billed for each hour it is allocated to you, at a rate based on its size. Storage is billed for the amount you keep, and some storage and network services are billed for the data you move. In particular, data leaving Azure for the internet is charged, while data coming in is generally not. The important consequence is that a resource costs money whether or not anyone is using it. A server nobody logs into still bills for every hour it exists.

### Stopped is not the same as deallocated

The most common surprise is about shutting down a virtual machine. A VM goes through several states, and two of them look alike.

If you shut Windows down from inside the operating system, or use the stop command that simply powers it off, the VM shows as **Stopped**. It still holds on to the hardware Azure reserved for it, and you are still billed for its compute. If you stop it through Azure so that the hardware is released, it shows as **Stopped (deallocated)**, and the compute charge ends. In the portal, the Stop button does this; in the command line you use `az vm deallocate`.

Even a deallocated VM is not free. Its disks still exist and are billed, and a public IP address that you reserved is billed too. Only deleting those stops their charges. Deallocating is right for a server you will use again next week; deleting is right for one you will not.

### Tags tell you who is spending

A bill with ten thousand lines is useless if you cannot tell whose they are. This is what tags are for. If every resource carries `CostCenter` and `Owner` tags, **Microsoft Cost Management**, the part of the portal that analyzes spending, can group and filter the bill by those tags: how much did payroll cost this month, which team's cost rose?

Remember from the first lesson that tags do not pass down from a resource group to its resources. If you tag the group and not the resources, a cost report filtered on that tag will show almost nothing. The usual fix is Azure Policy, which can require the tags on new resources or copy them from the group. Cost Management can also show spending by subscription, resource group, resource type or location without any tags, so start there when you need a quick answer.

### Budgets and alerts

Looking at a report only helps if you look. A **budget** is an amount you set for a scope, such as a subscription or a resource group, for a month or another period. You then add **alerts** at percentages of that amount, for example one at 80 percent that emails the team lead and one at 100 percent that emails the manager. You can also base an alert on the forecast, so that Azure warns you when it expects you to go over.

A budget on its own does not stop anything. It warns. Spending continues after the alert fires, and the invoice is still what it is. A budget can be connected to an **action group**, which can run an automation such as sending a message to a chat channel or starting a script that deallocates test VMs, but you have to build that deliberately. Treat a budget as a smoke alarm and not as a sprinkler.

### Ways to pay less

Once you can see where the money goes, a few steps reduce it. Delete resources you no longer need, and deallocate the ones you need only part of the time, for instance test servers that are used only during working hours. Choose a smaller VM size when a server is barely using its capacity. **Azure Advisor**, a free recommendation service in the portal, lists such candidates, including VMs that run at low utilization.

For servers that must run all the time, you can commit to a fixed amount of usage for one or three years in return for a lower price. A **reservation** commits you to a specific resource, such as one VM size in one region. A **savings plan** commits you to an hourly spending amount that applies flexibly across services. Both are only worth buying when the workload is steady, because you pay for the commitment even if you stop using the resource. If you already have Windows Server licenses with Software Assurance, the **Azure Hybrid Benefit** lets you use them in Azure, which removes the Windows license portion of a VM's price. Check the licensing terms before relying on it.

### A routine for Fabrikam

Fabrikam's IT lead sets up three things. Every resource group and resource is tagged with `Owner` and `CostCenter`, and a policy requires these tags on new resources. A monthly budget on each subscription emails the team at 80 and 100 percent. And on the first working day of each month, someone opens Cost Management, groups the last month by resource group, and asks about anything that grew. The review is short. What it prevents is the discovery, at the end of a quarter, that a test environment has been running at full price since the spring.

### In practice

Tag a resource group for cost reporting. `az group update` changes tags on an existing group, and the tags replace the previous ones:

```bash
az group update --name rg-payroll-test --tags CostCenter=1234 Environment=test Owner=ITOps
```

Tag an existing resource without replacing its other tags, using PowerShell. `-Operation Merge` adds to what is already there:

```powershell
$r = Get-AzResource -ResourceGroupName rg-payroll-test -Name vnet-payroll-test
Update-AzTag -ResourceId $r.ResourceId -Tag @{ CostCenter = "1234" } -Operation Merge
```

Stop compute billing for a VM, deallocating it rather than just shutting it down:

```bash
az vm deallocate --resource-group rg-payroll-test --name vm-payroll-test01
az vm get-instance-view --resource-group rg-payroll-test --name vm-payroll-test01 \
    --query "instanceView.statuses[1].displayStatus" --output tsv
```

The second command should print `VM deallocated`. Find the VMs in a group that are still running, which are the ones still billing for compute:

```bash
az vm list --resource-group rg-payroll-test --show-details --query "[].{Name:name, State:powerState}" --output table
```

Create the budget in the portal under **Cost Management + Billing**, then **Budgets**, choosing the scope, the amount and an alert at 80 percent with an email recipient.

### Common mistakes

- Believing a budget stops spending. It only warns.
- Shutting down a VM from within Windows and expecting the charge to stop.
- Forgetting that disks and reserved public IP addresses keep billing after the VM is deallocated.
- Leaving test resources running over weekends and holidays.
- Skipping tags, then being unable to say which team caused a cost jump.

### Key ideas

- Resources bill for as long as they exist, used or not, and data leaving Azure is charged.
- Only a deallocated VM stops its compute charge, and its disks and reserved addresses still bill.
- Tags, which are not inherited, let Cost Management group spending by team and project.
- Budgets alert and do not stop spending; reservations and savings plans reduce the price of steady workloads.

### Key terms

- **Deallocate**: stop a VM so its compute charge ends.
- **Tag**: a name and value label on a resource.
- **Budget**: a spending threshold with alerts.
- **Reservation**: a one- or three-year commitment for a lower price.
- **Savings plan**: a commitment to an hourly spend, applied across services, for a lower price.
- **Cost Management**: the Azure tool for viewing and analyzing spending.
