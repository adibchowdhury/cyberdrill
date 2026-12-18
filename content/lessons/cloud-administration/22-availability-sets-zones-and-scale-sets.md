# Module 22: High Availability: Zones, Availability Sets and Scale Sets

One virtual machine is one point of failure. The host it runs on can fail, the platform can reboot it for maintenance, or a whole data centre can lose power. High availability means designing so that one of these events does not take the service down. This module covers the Azure tools for it: availability sets, availability zones and scale sets. It also covers how to read a service level agreement (SLA) so you can say honestly what a design will and will not survive. The AWS equivalents are named along the way.

## Lesson 1: Why a single VM is a risk

Before fixing a design you have to see where it can break. A web app on one VM looks simple, but it depends on a chain of things, and any one of them can be the weak link.

### Key ideas
- A **single point of failure** is any one component whose failure stops the whole service. One VM, one disk, one database, one network path or one person who knows the password are all examples.
- A VM runs on a physical **host** in a rack in a data centre. Hosts fail, and Azure also reboots or moves hosts for **planned maintenance**. A single VM has nothing to take over while that happens.
- Failures come in different sizes: one VM, one host or rack, one data centre, or a whole region. Each larger failure needs a bigger design to survive it (Module 4).
- **Availability** is the share of time a service works, often written as a percentage such as 99.9%. **Resilience** is the ability to keep working, or recover quickly, when something fails.
- Redundancy has a cost. Two VMs cost roughly twice as much as one, plus a load balancer. The right amount depends on what an outage costs the business.
- A load balancer is needed too. Two VMs behind no load balancer give you two separate servers, not one resilient service.
- The AWS equivalent of a failure boundary is the **Availability Zone**, and the same single point of failure idea applies to one EC2 instance.

### In practice
- Find VMs that are not in any availability set or zone. A VM with no zone and no set returns an empty value:

```bash
az vm list --resource-group rg-prod-shop \
  --query "[].{name:name,zones:zones,availabilitySet:availabilitySet.id}" --output table
```

- Check what a VM's disks are, since the SLA for one VM depends on it:

```bash
az vm show --resource-group rg-prod-shop --name vm-shop-weu-001 \
  --query "{size:hardwareProfile.vmSize,os:storageProfile.osDisk.managedDisk.storageAccountType}" \
  --output json
```

- Write down the chain a request follows (DNS name, public IP, load balancer, VM, disk, database) and mark every step with only one copy. That list is the real work for the ticket.

### Common mistakes
- Assuming the cloud is always up. The platform is reliable, but one VM is still one VM.
- Fixing only the VM and leaving one database or one load balancer as the next single point of failure.
- Building two VMs but putting them in the same place, so one host problem takes both.
- Treating a restart for maintenance as an outage nobody could avoid. A design with two VMs avoids it.
- Not asking what an hour of downtime costs before choosing how much redundancy to buy.

### Key terms
- **Single point of failure**: one component whose failure stops the service.
- **Availability**: the percentage of time a service is working.
- **Resilience**: the ability to keep working or recover quickly after a failure.
- **Planned maintenance**: platform updates that can reboot or move a VM.

## Lesson 2: Availability sets and fault domains

An availability set spreads VMs inside one data centre so that a single rack or a maintenance reboot does not hit them all at once. It is the older, cheaper option and still common on existing estates.

### Key ideas
- An **availability set** is a logical grouping of VMs. Azure places the VMs in different fault domains and update domains.
- A **fault domain** is a group of hardware that shares a power source and network switch, much like a rack. VMs in different fault domains do not fail together from a rack-level fault. A set has up to three fault domains in most regions, and fewer in some. Check the current limit for the region.
- An **update domain** is a group of VMs that Azure may reboot together during planned maintenance. Azure reboots one update domain at a time and allows time for it to recover before the next. A set defaults to 5 update domains and can use up to 20.
- VMs are spread across these domains in turn, so with two VMs and two or more fault domains each VM lands in its own.
- All VMs in a set are in one data centre. An availability set protects against a rack failure and maintenance, but not against the whole data centre failing.
- You choose the availability set when you **create the VM**. You cannot add an existing VM to a set afterwards without recreating it. Keep each tier of an app (web, app) in its own set.
- The availability set itself is free. You pay for the VMs. Put the VMs behind a load balancer so traffic moves to the surviving VM.
- Microsoft's SLA for two or more VMs in an availability set is 99.95%. A single VM using Premium SSD or Ultra Disk for all disks is 99.9%. Check the current SLA page before quoting a number.
- In AWS, the nearest idea is a **spread placement group**, which puts instances on separate hardware. AWS spreads across zones with Auto Scaling groups instead.

### In practice
- Create the set with two fault domains and five update domains:

```bash
az vm availability-set create --resource-group rg-prod-shop --name avset-shop-web \
  --platform-fault-domain-count 2 --platform-update-domain-count 5
```

- Create a VM inside it (repeat for the second VM):

```bash
az vm create --resource-group rg-prod-shop --name vm-shop-web-01 \
  --image Ubuntu2204 --size Standard_D2s_v5 --admin-username azureadmin \
  --generate-ssh-keys --availability-set avset-shop-web
```

- See which fault and update domain each VM landed in:

```bash
az vm get-instance-view --resource-group rg-prod-shop --name vm-shop-web-01 \
  --query "{fd:instanceView.platformFaultDomain,ud:instanceView.platformUpdateDomain}" \
  --output json
```

### Common mistakes
- Creating the VMs first and expecting to add them to a set later.
- Putting the web and database VMs in one set, so maintenance and failures hit unrelated roles together.
- Using an availability set and thinking it protects against a data centre outage.
- Forgetting the load balancer, so the second VM never receives traffic.
- Leaving a single VM in a set, which gives no benefit.

### Key terms
- **Availability set**: a grouping that spreads VMs across fault and update domains in one data centre.
- **Fault domain**: hardware that shares power and network, like a rack.
- **Update domain**: a group of VMs rebooted together during planned maintenance.
- **Spread placement group**: the AWS option that places instances on separate hardware.

## Lesson 3: Availability zones

Availability zones go one step further. They are separate locations inside one region, so a power or cooling failure in one does not affect the others.

### Key ideas
- An **availability zone** is a physically separate location within an Azure region, with its own power, cooling and networking. Regions that support zones have at least three. Not every region does, so check before you design (Module 4).
- You place a VM in one zone (1, 2 or 3). A VM pinned to a zone is a **zonal** resource. Two VMs in two different zones survive the loss of one zone.
- Some services are **zone-redundant**: Azure spreads them across zones for you. A Standard load balancer with a Standard public IP can be zone-redundant. Zone-redundant storage (ZRS) copies data to several zones.
- A VM can be in a zone or in an availability set, not both. Zones are the stronger protection, so new designs usually choose zones where the region offers them.
- The SLA for two or more VMs across two or more zones is 99.99%, higher than the 99.95% for an availability set. Check the current SLA page.
- Zones cost more in design effort. Each zone needs its own VM, and a data tier such as a database must also span zones, or it becomes the new single point of failure. Check current pricing for traffic that moves between zones.
- Azure maps your subscription's zone numbers to physical zones separately from other subscriptions, so "zone 1" for you may not be "zone 1" for another team.
- AWS **Availability Zones** work the same way. Your instances, subnets and load balancer must be spread across at least two of them.

### In practice
- List the zones a VM size supports in a region:

```bash
az vm list-skus --location westeurope --size Standard_D2s_v5 \
  --query "[].{size:name,zones:locationInfo[0].zones}" --output table
```

- Create a VM in zone 1, and a second one in zone 2:

```bash
az vm create --resource-group rg-prod-shop --name vm-shop-web-01 \
  --image Ubuntu2204 --size Standard_D2s_v5 --admin-username azureadmin \
  --generate-ssh-keys --zone 1
```

- Create a public IP that is zone-redundant, to put in front of the load balancer:

```bash
az network public-ip create --resource-group rg-prod-shop --name pip-shop \
  --sku Standard --zone 1 2 3
```

### Common mistakes
- Putting both VMs in the same zone and calling it zone resilient.
- Spreading the web tier across zones but leaving a single-zone database.
- Choosing a region or VM size that does not support zones, and finding out after the design is approved.
- Expecting to change a VM's zone later. It is set at creation; moving it means recreating it from a snapshot.
- Not testing: stop one VM and confirm the site stays up.

### Key terms
- **Availability zone**: a physically separate location inside a region.
- **Zonal resource**: a resource pinned to one zone.
- **Zone-redundant**: a service Azure spreads across zones automatically.
- **Region**: a geographic area containing one or more data centres.

## Lesson 4: Scale sets

A scale set manages a group of identical VMs as one unit. It spreads them for you, replaces failed ones and lets the count grow or shrink.

### Key ideas
- A **Virtual Machine Scale Set (VMSS)** creates and manages a group of VMs from one definition (image, size, network, extensions). You change the definition once and the group follows.
- Scale sets have two orchestration modes. **Flexible** is the one Microsoft recommends for new deployments and mixes well with other VMs. **Uniform** is the older mode that treats all instances as identical. Check Microsoft Learn for the current feature differences.
- A scale set can be **spread across zones**. You pass the zones you want and instances are distributed between them. It can also spread across fault domains inside a zone.
- A scale set needs a front end to share traffic: a load balancer or an Application Gateway. It sends traffic only to instances that pass a **health probe**.
- **Automatic instance repairs** can replace an instance that fails its health check, so the group heals itself.
- Setting an instance count changes capacity by hand. **Autoscale** rules change it from metrics (Module 23).
- The scale set itself is free. You pay for the VMs, disks, load balancer and any public IP.
- Do not log in and configure each instance by hand. Put the setup in the image or a startup script, or the next instance created will not match.
- The AWS equivalent is an **Auto Scaling group** built from a launch template, spread across subnets in several Availability Zones.

### In practice
- Create a zone-spread scale set of three instances:

```bash
az vmss create --resource-group rg-prod-shop --name vmss-shop-web \
  --orchestration-mode Flexible --image Ubuntu2204 --vm-sku Standard_D2s_v5 \
  --instance-count 3 --zones 1 2 3 --admin-username azureadmin --generate-ssh-keys
```

- List the instances and the zone each is in:

```bash
az vmss list-instances --resource-group rg-prod-shop --name vmss-shop-web \
  --query "[].{name:name,zone:zones[0],state:provisioningState}" --output table
```

- Change the instance count by hand:

```bash
az vmss scale --resource-group rg-prod-shop --name vmss-shop-web --new-capacity 4
```

### Common mistakes
- Using a scale set with one instance and no load balancer, which gives no resilience.
- Setting up each instance by hand, so replacements come up empty.
- Skipping the health probe, so a broken instance keeps receiving traffic.
- Choosing zones the VM size or region does not support.
- Forgetting that more instances mean a bigger bill.

### Key terms
- **Virtual Machine Scale Set (VMSS)**: a managed group of identical VMs.
- **Orchestration mode**: Flexible or Uniform, how the scale set manages its instances.
- **Health probe**: a check a load balancer uses to decide whether an instance gets traffic.
- **Auto Scaling group**: the AWS equivalent of a scale set.

## Lesson 5: Reading a service level agreement

An SLA is a promise with a price attached. It tells you how much downtime a provider accepts before it owes you a credit. It does not tell you what your own design will deliver.

### Key ideas
- An **SLA** states a percentage of availability over a period, usually a month, and the **service credit** you can claim when the provider misses it. The credit is a discount on the bill, not compensation for lost sales.
- Convert percentages into time. Over a year, 99.9% allows about 8.8 hours of downtime, 99.95% about 4.4 hours, and 99.99% about 53 minutes. Over a 30-day month, 99.9% is about 43 minutes and 99.99% about 4 minutes.
- Azure publishes a different VM SLA for each design: a single VM with premium disks, two or more VMs in an availability set, and two or more VMs across zones. The higher SLAs only apply if you set the design up as the provider requires, so read the conditions.
- A **composite SLA** combines services. In a chain where each service is needed, multiply the SLAs. A web tier at 99.99% in front of a database at 99.95% gives about 99.94%. Two independent copies of the same thing improve the figure: the chance both fail is much smaller than the chance one does.
- The SLA covers the platform, not your mistakes. A bad deployment, an expired certificate or a deleted resource is not the provider's downtime.
- An SLA is the minimum the provider agrees to, not a forecast. Say "the design is covered by a 99.99% SLA", not "it will be up 99.99% of the time".
- Write down the **RTO** (how long you can be down) and **RPO** (how much data you can lose) the business accepts, then pick the cheapest design that meets them.
- AWS also publishes SLAs, for example a region-level EC2 SLA for instances running in more than one Availability Zone. Check the current figure and the conditions.

### In practice
- Work out the downtime a figure allows:

```bash
for s in 99.9 99.95 99.99; do awk -v s=$s 'BEGIN { printf "%s%% -> %.1f hours a year\n", s, (100 - s) / 100 * 8760 }'; done
```

- Combine a chain of services in PowerShell:

```powershell
$web = 0.9999; $db = 0.9995
"Chain: {0:P3}" -f ($web * $db)
```

- Record the answer for the change ticket in a short table: current design and SLA, proposed design and SLA, extra monthly cost, and what the design still does not cover (for example a whole-region failure).

### Common mistakes
- Quoting the SLA as a guarantee of uptime.
- Forgetting that the database or load balancer sets the real figure for the whole chain.
- Comparing SLAs without reading the conditions, such as the need for premium disks or two instances.
- Spending on 99.99% for an internal tool that can be down for an hour.
- Ignoring cost in the proposal. Always show the extra monthly cost next to the better SLA.

### Key terms
- **SLA**: a service level agreement, the provider's availability promise.
- **Service credit**: the discount you may claim when the SLA is missed.
- **Composite SLA**: the combined availability of several services used together.
- **RTO / RPO**: the time you can be down and the data you can lose.

## Lesson 6: Zone-redundant versus zonal PaaS and composite SLAs

Zones protect more than VMs. Platform services such as databases, app hosting and storage can use them too, but each service offers zones in its own way, and the SLA of the whole application depends on every part.

### Key ideas
- A **zonal** resource is pinned to one zone that you choose. A VM in zone 1 is zonal. If zone 1 fails, it fails, so you need a second copy in another zone.
- A **zone-redundant** resource is spread across zones by the platform, with no zone to choose. It keeps working when one zone is lost, and the failover is handled by the service.
- Many PaaS services offer zone redundancy as an option, often on higher tiers and in regions that support zones. Examples are Azure SQL Database, App Service plans, zone-redundant storage (ZRS) and Standard load balancers. Check each service's current documentation for the tier and region.
- Zone redundancy usually costs more, because the service runs extra copies. Check current pricing before you promise it.
- AWS has the same split. An RDS **Multi-AZ** deployment keeps a standby in another Availability Zone, and S3 stores data across multiple zones by default.
- **Composite SLA**: when an application needs several services in a chain, the application is only available when all of them are. Multiply the figures. A web tier at 99.99% and a database at 99.95% give 0.9999 × 0.9995 = 0.99940, or about 99.94%. A chain is always weaker than its weakest link.
- **Redundant paths** work the other way. If either of two independent copies is enough, the chance both fail is the product of their failure rates, so availability = 1 − (1 − a)². Two independent 99.9% copies give 99.9999% on paper. This only holds if the failures really are independent, which is why the copies must sit in different zones.
- A design is only as available as its least-redundant part. A zone-redundant web tier in front of a single-zone database is still a single point of failure.

### In practice
- Create a zone-redundant database and storage account (the SKU, tier and option names can change, so check the current CLI reference):

```bash
az sql db create --resource-group rg-prod-shop --server sql-shop-prod \
  --name shopdb --edition GeneralPurpose --zone-redundant true

az storage account create --resource-group rg-prod-shop --name stshopprod01 \
  --location westeurope --sku Standard_ZRS
```

- Create a zone-redundant App Service plan, which needs enough instances to spread across zones:

```bash
az appservice plan create --resource-group rg-prod-shop --name plan-shop \
  --sku P1v3 --zone-redundant --number-of-workers 3
```

- Work out a composite SLA for a design proposal, using the SLA figures from the current pages:

```powershell
$web = 0.9999; $db = 0.9995; $storage = 0.9999
"Chain: {0:P3}" -f ($web * $db * $storage)
"Two independent copies of the DB: {0:P5}" -f (1 - [math]::Pow(1 - $db, 2))
```

- Write the design review note: for each tier, zonal or zone-redundant, the current SLA, the extra monthly cost, and the single point of failure that is still left.

### Common mistakes
- Assuming zone redundancy is on by default. Many services need it set at creation, and some cannot be changed later.
- Making the web tier zone-redundant while the database stays in one zone.
- Multiplying SLAs for parallel copies as if they were in a chain, or the reverse.
- Counting two copies in the same zone as redundant. They fail together.
- Forgetting the services outside the box on the diagram, such as DNS, identity and the deployment pipeline.

### Key terms
- **Zonal**: pinned to one availability zone by you.
- **Zone-redundant**: spread across zones by the platform.
- **Multi-AZ**: AWS term for a standby copy in a second Availability Zone.
- **Composite SLA**: the combined availability of services used together.
- **Single point of failure**: a part whose failure takes the whole application down.
