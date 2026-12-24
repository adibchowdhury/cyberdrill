# Module 22: High Availability: Zones, Availability Sets and Scale Sets

One virtual machine is one point of failure. The host it runs on can fail, the platform can reboot it for maintenance, or a whole data centre can lose power. High availability means designing so that one of these events does not take the service down. This module covers the Azure tools for it: availability sets, availability zones and scale sets. It also covers how to read a service level agreement (SLA) so you can say honestly what a design will and will not survive. The AWS equivalents are named along the way.

## Lesson 1: Why a single VM is a risk

Suppose the finance team of a retailer, Contoso, runs its online shop on one VM called `vm-shop-weu-001` in West Europe. The shop works well for months, so nobody thinks about what happens when that machine stops. Then one Tuesday morning Azure restarts the host for maintenance, the shop disappears for several minutes, and customers see an error page. Nothing was misconfigured, and no one made a mistake. The design simply had no second copy. This lesson shows where a design like this can break and how to describe the risk in terms the business understands, so you can decide how much protection to buy.

### Where a single VM depends on things that can fail

A VM is not a magic object floating in the cloud. It runs on a physical machine called a **host**, which sits in a **rack** (a metal frame of servers sharing a power feed and a network switch) inside a **data centre** (a building with its own power and cooling), which belongs to a **region** (a group of data centres in one geographic area, covered in Module 4). Each of these layers can fail, and a failure at each layer affects a different number of VMs.

A failed host takes down only the VMs on it. A failed rack or switch takes down every host on it. A power or cooling failure in a data centre takes down everything in the building. A region-wide problem, such as a faulty software update from the provider, can take down every data centre in the region at once. Each larger failure happens less often than the one before it, and each needs a larger and more expensive design to survive.

Planned events matter too. Azure regularly updates the hosts that VMs run on, and some updates need to reboot the host or pause the VM briefly. Azure announces planned maintenance, but a single VM has nothing to take over while it happens, so the shop is down for that time even though the platform was working as designed.

### What a single point of failure is

A **single point of failure** is any component that has no spare, so that when it fails, the whole service fails. The VM is the obvious one, but the list is longer. Follow one customer request in the shop: the name `shop.contoso.example` is looked up in DNS, the answer is one public IP address, the address leads to one load balancer or straight to one VM, the VM reads a disk, and the application asks one database for the products. If any one of these has only a single copy, it is a single point of failure. Even a person can be one: if only a single engineer knows the administrator password and she is on holiday, the service has a single point of failure that no technology can fix.

Fixing the VM and ignoring the others only moves the weak spot. A pair of web servers in front of a single database is exactly as dependent on that one database as before.

### Availability and resilience in numbers

**Availability** is the share of time a service is working, written as a percentage. A service that is up for 99.9% of a month is down for about 43 minutes of it. Lesson 5 turns more percentages into minutes. **Resilience** is a broader idea: the ability to keep working, or to recover quickly, when something fails. A design can be resilient without being perfect. If one VM dies and a second takes over within seconds, users may never notice.

Neither idea is free. A second VM costs about as much as the first, and you need a load balancer, which is a service that receives users' requests and shares them between several VMs. Without it, two VMs are just two separate servers, and users still type in the address of one of them. The right amount of redundancy depends on what an hour of downtime costs. For an internal tool that people can do without for an afternoon, a single VM and a restore from backup might be the right answer. For the shop, which earns money every minute, a second copy pays for itself quickly.

### Turning the problem into a ticket

When a manager asks "is the shop safe?", you answer with a list, not with a feeling. Write down the path a request follows, from the DNS name to the data, and mark every step that has only one copy. Then for each marked step, note which failure takes it down (host, rack, data centre, region) and what the owner would have to do to bring it back. That list is the real result of the investigation. The next lessons give you the tools to remove each weak point: availability sets and zones to spread VMs, scale sets to manage a group of them, and the SLA to describe what you achieved.

AWS has the same layers. Its failure boundary is the **Availability Zone**, and a single EC2 instance in one zone is exactly as exposed as a single Azure VM. The solution has the same shape: more than one copy, in more than one place, behind something that shares the traffic.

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

### Key ideas
- A single point of failure is any component with no spare; a VM, a disk, a database or a person can be one.
- Failures come in sizes: host, rack, data centre and region, plus planned maintenance reboots.
- Availability is the percentage of time a service works; resilience is the ability to keep working or recover fast.
- Redundancy costs money and needs a load balancer, so match it to what an outage costs.

### Key terms
- **Single point of failure**: one component whose failure stops the service.
- **Availability**: the percentage of time a service is working.
- **Resilience**: the ability to keep working or recover quickly after a failure.
- **Planned maintenance**: platform updates that can reboot or move a VM.

## Lesson 2: Availability sets and fault domains

Contoso decides to run the shop on two VMs behind a load balancer. That helps only if the two VMs do not sit in the same rack and do not get rebooted for maintenance together. By default, Azure is free to place both on neighbouring hardware. An **availability set** is how you tell Azure to keep them apart. It is the older and cheaper of Azure's two ways of doing this and is still common on existing estates, so you will meet it often.

### What an availability set does

An availability set is a logical grouping of VMs that you name when you create them. Azure then places the VMs in the set on different hardware inside one data centre, using two ideas: fault domains and update domains. The set protects against a rack-level failure and against maintenance, and it does not protect against the data centre itself failing, because every VM in the set is in the same one.

A **fault domain** is a group of hardware that shares a power supply and a network switch, in practice much like a rack. If the rack loses power, every VM in that fault domain stops, but VMs in other fault domains keep running. A set can use up to three fault domains. Some regions offer fewer, so check the limit for yours. You choose the count when you create the set, and Azure does not let you change it afterwards.

An **update domain** is a group of VMs that Azure may restart together during planned maintenance. Azure restarts one update domain at a time and gives it time to recover, which Microsoft documents as 30 minutes, before moving on to the next. A set uses five update domains by default and can use up to 20.

### How the VMs are spread

As you add VMs to the set, Azure assigns them to fault and update domains in turn. With two VMs and two fault domains, the first VM lands in fault domain 0 and update domain 0, and the second in fault domain 1 and update domain 1. A failed rack therefore takes one of them, and one maintenance reboot touches one of them. If you add a sixth VM to a set with five update domains, it goes to the same update domain as the first, and the seventh with the second, and so on.

A few details change how this works in practice. You choose the set when you create the VM, and in the standard workflow that is the only time. Plan this before you build: Microsoft's documentation describes the set as something VMs are created into, and changing it afterwards is awkward, so treat the choice as fixed. Keep each tier of an application in its own set, for example one for the web VMs and one for the application VMs, because VMs that do different jobs should not be restarted or lost together by accident, and a set that mixes them gives you less control. Do not stop and deallocate a VM between deploying two VMs of the same set, because the second VM's disk can end up in the same fault domain as the first. Only VMs with managed disks can be in a managed availability set.

### Cost, SLA and the load balancer

An availability set costs nothing by itself. You pay for the VMs. Microsoft's SLA for two or more VMs in an availability set is 99.95%, and for one VM using premium SSD or Ultra Disk for all its disks it is 99.9%. Always check the current SLA page before you quote either number.

The set does not send any traffic. Put a load balancer in front, with a health probe that checks each VM, so that users are sent to the surviving VM when one is down. Without it, the second VM sits idle and the shop still goes down with the first.

### When to choose it

Availability sets give lower network delay between the VMs than zones do, because the VMs are physically closer. They are useful in regions that have no availability zones and for existing workloads that are already built this way. For new designs, Microsoft's guidance is different: it recommends scale sets in Flexible orchestration (Lesson 4) for the widest range of features, and zones (Lesson 3) when the region supports them, because they protect against a larger failure.

The nearest AWS idea is a **spread placement group**, which places a small group of instances on distinct underlying hardware. AWS reaches for a bigger answer first, though: it spreads instances across several Availability Zones with an Auto Scaling group.

### In practice

- Create the set with two fault domains and five update domains:

```bash
az vm availability-set create --resource-group rg-prod-shop --name avset-shop-web \
  --platform-fault-domain-count 2 --platform-update-domain-count 5
```

- Create a VM inside it (repeat for the second VM, with a different name):

```bash
az vm create --resource-group rg-prod-shop --name vm-shop-web-01 \
  --image Canonical:ubuntu-24_04-lts:server:latest --size Standard_D2s_v5 \
  --admin-username azureadmin --generate-ssh-keys --availability-set avset-shop-web
```

- See which fault and update domain each VM landed in. Two VMs should show different values:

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

### Key ideas
- An availability set spreads VMs across fault domains (shared power and switch) and update domains (restarted together) in one data centre.
- Fault domains protect against rack failures; update domains protect against maintenance; neither protects against losing the data centre.
- You choose the set at creation, keep each tier in its own set, and put a load balancer in front.
- The set is free and has a 99.95% SLA with two or more VMs; zones and scale sets are the usual choice for new designs.

### Key terms
- **Availability set**: a grouping that spreads VMs across fault and update domains in one data centre.
- **Fault domain**: hardware that shares power and network, like a rack.
- **Update domain**: a group of VMs rebooted together during planned maintenance.
- **Spread placement group**: the AWS option that places instances on separate hardware.

## Lesson 3: Availability zones

An availability set keeps Contoso's two shop VMs on different racks, but both racks are in one data centre. If that building loses power or cooling, both VMs go down together. Availability zones answer that problem by moving the copies into different buildings. This lesson explains what a zone is, how to put VMs in zones, and where the design still has gaps that people forget.

### What a zone is

An **availability zone** is a group of one or more data centres inside a region, with its own power, cooling and networking. Zones are separated by several kilometres, so a local event such as a power failure or a fire is unlikely to affect more than one, yet they are close enough, usually within about 100 kilometres, to be joined by a fast network. Microsoft aims for round-trip delay between zones of under about two milliseconds, and it does not charge for data moved between zones in one region. A region that supports zones has at least three, and some regions do not support zones at all, so check before you design (Module 4 explains how).

When a zone fails, the other zones in the region keep working. A design that has a copy in each of two or more zones survives the loss of any one of them.

### Zonal and zone-redundant

There are two ways a resource can use zones, and the difference matters. A **zonal** resource is pinned to one zone that you choose. A VM in zone 1 is zonal. If zone 1 fails, that VM fails, so you protect yourself by creating a second, separate VM in zone 2 and running both behind a load balancer. You are responsible for the spreading, the replication and the failover between them.

A **zone-redundant** resource is spread across zones by the service itself, and you do not choose zones one by one. Examples are zone-redundant storage (ZRS), which keeps copies of your data in several zones, and a Standard load balancer with a zone-redundant public IP address. If a zone is lost, the service carries on and handles the failover for you. A resource that is neither is called nonzonal or regional: Azure may place it in any zone, and if that zone fails, you have no control over whether it was yours.

### Putting VMs in zones

You pick the zone when you create the VM, with the number 1, 2 or 3, and a VM can be in a zone or in an availability set but not both. Zones are the stronger protection, so a new design uses them wherever the region offers them. Not every VM size is available in every zone, so you first list which zones a size supports, as in the examples below.

One detail catches people out. The zone numbers belong to your subscription: Azure maps each subscription's zone 1, 2 and 3 onto the physical zones separately, so your "zone 1" may be another team's "zone 2". The numbers are consistent inside your subscription, but you cannot compare them with another subscription's without looking up the mapping.

The zone of a VM is fixed at creation. Moving it means building a new VM from a snapshot of its disks (Module 21), so choose the zones in the design stage.

### What the design must also cover

Spreading the web tier across zones is not enough. Each zone needs its own copy of every layer that the shop depends on, or a shared layer that is itself zone-redundant. If the web VMs run in zones 1 and 2 but the database runs in a single zone, a failure of that zone still stops the shop, and the database has become the new single point of failure. Check each layer in turn: load balancer, web VMs, application VMs, database and storage.

Zones cost more in effort and in money. You run more VMs, and some services charge more for their zone-redundant options, so check current pricing. Microsoft's guidance is to use multiple zones for production workloads wherever the region supports them, and for mission-critical workloads to consider multiple regions as well, because zones do not protect against an entire region failing.

### The SLA and the test

With two or more VMs across two or more zones, Microsoft's VM SLA is 99.99%, against 99.95% for an availability set. As always, read the current page for the conditions. Whatever the SLA says, test the design: stop one VM, or one zone's VMs, and confirm that the shop stays up and that the load balancer's health probe takes the stopped VM out of rotation.

AWS **Availability Zones** work in the same way. Your instances, subnets and load balancer must be spread across at least two of them, and each zone needs its own subnet.

### In practice

- List the zones a VM size supports in a region:

```bash
az vm list-skus --location westeurope --size Standard_D2s_v5 \
  --query "[].{size:name,zones:locationInfo[0].zones}" --output table
```

- Create a VM in zone 1, and a second one with `--zone 2`:

```bash
az vm create --resource-group rg-prod-shop --name vm-shop-web-01 \
  --image Canonical:ubuntu-24_04-lts:server:latest --size Standard_D2s_v5 \
  --admin-username azureadmin --generate-ssh-keys --zone 1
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

### Key ideas
- A zone is a separate group of data centres in a region with its own power, cooling and network; a zone-capable region has at least three.
- A zonal resource is pinned to one zone by you; a zone-redundant resource is spread by the service.
- Every layer needs its own copy or a zone-redundant service, or it becomes the new single point of failure.
- Two or more VMs across zones carry a 99.99% SLA; zones do not protect against the loss of a whole region.

### Key terms
- **Availability zone**: a physically separate location inside a region.
- **Zonal resource**: a resource pinned to one zone.
- **Zone-redundant**: a service Azure spreads across zones automatically.
- **Region**: a geographic area containing one or more data centres.

## Lesson 4: Scale sets

Contoso now has the shop's web servers running in two zones, and a colleague asks for a third, then a fourth for the sales weekend. Each new VM means repeating the same long command, installing the same software and adding the VM to the load balancer, and every time there is a chance that one of them comes out slightly different. A **Virtual Machine Scale Set (VMSS)** removes that repetition. You describe the VM once, and Azure builds and manages a group of identical ones from that description.

### What a scale set manages

A scale set holds a **model**: the image, the size, the network settings, the extensions and the startup script that every instance should have. You say how many instances you want, and Azure creates them from the model. When you change the model, for example to a newer image, new instances use it, and how existing instances catch up depends on the orchestration mode and the upgrade policy, which Microsoft's documentation treats differently for Flexible and Uniform scale sets, so read the current page before you rely on a rolling update. If an instance is deleted or fails, the scale set can replace it with a fresh one that matches the model. You manage a fleet as one object instead of many.

This only works if the instances are disposable and identical. If an engineer signs in and hand-configures one instance, the next instance the scale set creates will not have that change, and the two will behave differently. Put every setting into the image or into the startup configuration, using the cloud-init approach from Module 20 on Linux, so a new instance starts out right.

### Flexible and Uniform

A scale set has an **orchestration mode**, chosen when you create it and impossible to change later. **Flexible** orchestration is the mode Microsoft recommends for new deployments. Its instances are ordinary Azure VMs, so you manage them with the normal VM commands, you can mix sizes and operating systems, and a Flexible scale set can hold up to 1,000 VMs. That limit is lower, 200, for the VM series that do not support memory-preserving updates when you ask for fixed spreading across several fault domains, so check the limit for your size. **Uniform** orchestration is the older mode, which treats every instance as an identical, scale-set-specific object managed through scale set commands, and it is still used by some services such as Azure Kubernetes Service. When the lesson or a command says "scale set" without more detail, assume Flexible, and check Microsoft Learn for the current feature differences before relying on one.

### Spreading across zones and fault domains

A scale set can spread its instances for you. You pass the list of zones, such as 1, 2 and 3, and the instances are distributed between them. Inside a zone or a region without zones, a Flexible scale set spreads instances across **fault domains** by default, which brings the benefits of Lesson 2 without you placing each VM. The SLA depends on the spread: Microsoft lists 99.95% for instances spread across fault domains and 99.99% for instances spread across multiple zones.

### The front end and health checks

A scale set creates VMs but does not send traffic to them. You put a load balancer or an Application Gateway in front. The load balancer sends traffic only to healthy instances, and it decides which are healthy through a **health probe**, a small request such as an HTTP GET to a known page. An instance that stops answering is taken out of rotation until it recovers. For Flexible scale sets, Microsoft states that application health is reported through the **Application Health extension** on the instances, not through a load balancer probe, so install it there.

The scale set can also use health to heal itself. With **automatic instance repairs**, an instance that stays unhealthy is replaced, so a failed web server returns without anyone being woken.

One networking detail for Flexible scale sets is that instances have no default outbound internet access, so you must give them an explicit route out, for example with a NAT gateway or a load balancer's outbound rules, if they need to download updates.

### Capacity and cost

Setting the instance count is a manual way to change capacity, such as raising it from three to four before the sales weekend. **Autoscale** changes the count automatically from rules, such as average CPU, and is the subject of Module 23. The scale set itself is free. You pay for the VMs, disks, load balancer and any public IPs, so more instances mean a bigger bill.

The AWS equivalent is an **Auto Scaling group**. It is built from a launch template, which plays the role of the model, and spread across subnets in several Availability Zones. It replaces instances that fail health checks, just as a scale set does.

### In practice

- Create a zone-spread scale set of three instances:

```bash
az vmss create --resource-group rg-prod-shop --name vmss-shop-web \
  --orchestration-mode Flexible --image Canonical:ubuntu-24_04-lts:server:latest \
  --vm-sku Standard_D2s_v5 --instance-count 3 --zones 1 2 3 \
  --admin-username azureadmin --generate-ssh-keys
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
- Skipping the health check, so a broken instance keeps receiving traffic.
- Choosing zones the VM size or region does not support.
- Forgetting that more instances mean a bigger bill.

### Key ideas
- A scale set creates and manages a group of identical VMs from one model; change the model, not the instances.
- Flexible orchestration is the recommended mode for new work and cannot be changed after creation.
- Zones and fault domains are spread for you; a load balancer with health checks shares the traffic, and automatic repairs replace unhealthy instances.
- Capacity is set by hand or by autoscale; configuration must live in the image or startup script.

### Key terms
- **Virtual Machine Scale Set (VMSS)**: a managed group of identical VMs.
- **Orchestration mode**: Flexible or Uniform, how the scale set manages its instances.
- **Health probe**: a check a load balancer uses to decide whether an instance gets traffic.
- **Auto Scaling group**: the AWS equivalent of a scale set.

## Lesson 5: Reading a service level agreement

Contoso's design review has one question left: "How reliable will the shop be?" Someone opens the Azure SLA page and says "99.99%". That sentence is true and nearly useless, because it describes what Microsoft promises about one service under certain conditions, not what the shop will deliver. A **service level agreement (SLA)** is a promise with a price attached. This lesson shows you how to read it, turn the percentages into minutes and combine several promises into one honest number.

### What an SLA promises

An SLA states a percentage of availability, measured over a period that is usually a month, and it states what the provider gives you if it misses the figure. That remedy is a **service credit**, a discount on a later bill. It is not compensation for sales you lost. So an SLA is not insurance: it tells you how seriously the provider treats downtime and gives you a minimum to design against.

It also covers only what the provider runs. A bad deployment, an expired certificate, a deleted resource or a wrong firewall rule is your outage, not the provider's. An SLA also comes with conditions. Azure publishes a different VM SLA for each design: one VM with premium disks, two or more VMs in an availability set, and two or more VMs across zones. The higher numbers apply only if you built the design as the SLA describes, so read the conditions, not just the number.

### Turning percentages into minutes

Percentages like 99.9 and 99.99 look almost the same, and the difference between them is a factor of ten in downtime. The conversion is simple: downtime = (100 − availability) ÷ 100 × the length of the period. Over a year of 8,760 hours, 99.9% allows about 8.8 hours of downtime, 99.95% about 4.4 hours and 99.99% about 53 minutes. Over a 30-day month, 99.9% is about 43 minutes, 99.95% about 22 minutes and 99.99% about four minutes.

Now ask what the business needs. A shop that makes most of its money in the evening may care a great deal about four minutes at the wrong time and little about 40 minutes at three in the morning. A planning figure with no link to money tends to drive either overspending or disappointment.

### Combining SLAs: chains and copies

A real application uses several services, and its availability depends on how they are connected. There are two cases.

In a **chain**, every service must work for the application to work. The shop needs its web tier and its database. The application is only available when both are, so you multiply the availabilities. A web tier at 99.99% and a database at 99.95% give 0.9999 × 0.9995 = 0.99940, about 99.94%. This is the **composite SLA**. It is always lower than the weakest service in the chain, and each extra service in the chain lowers it further.

With **redundant copies**, either one is enough, so the application fails only if both fail at once. If one copy is available a of the time, the chance that both are down is (1 − a) × (1 − a), so availability = 1 − (1 − a)². Two independent copies of a 99.9% component give 99.9999% on paper. The words "on paper" matter. The formula assumes the two failures are independent, which holds only if the copies really are separate, for example in different zones. Two copies in one rack fail together, and the calculation does not apply to them.

### An SLA is a minimum, not a forecast

The provider agrees to the SLA as a floor. It is not a forecast of what will happen. Say "the design is covered by a 99.99% SLA", not "it will be up 99.99% of the time". Microsoft's reliability guidance also separates the SLA from your own objectives: an SLA is the contract with financial consequences, while your **service level objective (SLO)** is your internal target, which should include your own risks such as releases, mistakes and on-call response, not only the platform's promises.

### Recovery targets

Availability describes how often you are up. Two other numbers describe what happens when you are not. The **recovery time objective (RTO)** is the longest outage the business accepts. The **recovery point objective (RPO)** is the most data it can lose, measured in time: an RPO of 15 minutes means that after a failure you may lose up to 15 minutes of orders. Write both numbers down with the business owner first, then choose the cheapest design that meets them. Spending on 99.99% for an internal tool that can be down for an hour is waste.

AWS publishes SLAs in the same way, such as a region-level EC2 SLA for instances running in more than one Availability Zone. They have conditions too, so check the current figure and what it requires before quoting it.

### In practice

- Work out the downtime a figure allows:

```bash
for s in 99.9 99.95 99.99; do awk -v s=$s 'BEGIN { printf "%s%% -> %.1f hours a year\n", s, (100 - s) / 100 * 8760 }'; done
```

The loop prints 8.8, 4.4 and 0.9 hours, which is about 53 minutes for the last one.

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

### Key ideas
- An SLA is a percentage over a period plus a service credit if missed; it covers the provider's part only and has conditions.
- Convert percentages into minutes to judge them; 99.9% is about 43 minutes a month and 99.99% about four.
- Multiply for a chain, and use 1 − (1 − a)² for independent copies.
- Agree RTO and RPO with the business and pick the cheapest design that meets them.

### Key terms
- **SLA**: a service level agreement, the provider's availability promise.
- **Service credit**: the discount you may claim when the SLA is missed.
- **Composite SLA**: the combined availability of several services used together.
- **RTO / RPO**: the time you can be down and the data you can lose.

## Lesson 6: Zone-redundant versus zonal PaaS and composite SLAs

Contoso has spread the shop's VMs across zones. The shop also uses managed services that are not VMs: a database, an app hosting plan for the admin site and a storage account for product images. These are **platform as a service (PaaS)** offerings, where Azure runs the machinery and you manage the data and settings (Module 2). They can use zones too, but each service does it in its own way, and the availability of the whole shop is limited by the weakest of them. This lesson shows how to check each one and how to combine the results.

### Zonal and zone-redundant platform services

Lesson 3 introduced the two forms. With PaaS the distinction becomes a purchasing decision. A **zonal** resource sits in one zone you choose. If that zone fails, the resource fails, so you must build a second copy elsewhere and manage the failover yourself. A **zone-redundant** resource is spread across zones by the service. When a zone fails, the service continues, and Microsoft handles the failover.

Many PaaS services offer zone redundancy as an option, usually on certain tiers and only in regions that support zones. Examples include Azure SQL Database (the vCore General Purpose, Business Critical and Hyperscale tiers and the DTU Premium tier, but not the Basic and Standard DTU tiers), App Service plans (the Premium v2 to v4 tiers), zone-redundant storage (ZRS) and Standard load balancers. The important point is that zone redundancy is rarely automatic. Microsoft's guidance is that availability zone support can depend on the service tier or SKU, and you should not assume every tier has it. Often you must ask for it when you create the resource, and for some services you cannot add it later without rebuilding. Read each service's current reliability guide for the tier and regions it applies to.

It usually costs more as well, because the service runs extra copies. Find the current price before you promise it in a design. A design review that promises zone redundancy for every service and then discovers that two of them are only available on a higher tier, at a higher price, is a common and avoidable surprise, so check the tier of each service early.

### What zone redundancy needs from you

Turning on the option is only part of the job. A zone-redundant App Service plan needs enough instances to spread over the zones: Microsoft's documentation requires at least two, and the platform raises a lower setting to two and bills for them. Zone redundancy adds no separate charge on those tiers, but the higher minimum instance count raises the bill. The example below uses three instances. A database that is zone-redundant keeps copies of the data in several zones, which protects against a zone loss but not against a bad deployment that deletes the data, so backups remain necessary. A storage account with ZRS survives a zone failure, but it still lives in one region.

AWS has the same split. An RDS **Multi-AZ** deployment keeps a standby copy of the database in a second Availability Zone and fails over to it, which is the zone-redundant idea for a database. S3 stores objects across multiple zones by default for most storage classes.

### Putting the numbers together

Now apply Lesson 5. The shop is a chain: the web tier at 99.99%, the database at 99.95% and the storage at 99.99%. The chain gives 0.9999 × 0.9995 × 0.9999, about 99.93%. It is lower than any single part. If one of these services were not zone-redundant, a zone failure could still stop it, so check the conditions of each SLA before you trust the paper figure.

Redundant copies lift the number when they are independent. Two copies of the database in different zones, either of which can serve the shop, give 1 − (1 − 0.9995)², about 99.999975%. Take care with how you choose between the two cases. Multiplying the figures of parallel copies as if they were a chain makes the answer too low. Treating a chain as parallel copies makes it too high. Treating two copies in the same zone as parallel is wrong, because one zone failure takes both.

### Finding the weakest part

A design is only as available as its least redundant part. A zone-redundant web tier in front of a single-zone database still stops when that zone fails. When you review a design, go through every box in the diagram and ask three questions: is it zonal or zone-redundant, what does the current SLA say for this tier, and what single point of failure is left? Remember the services outside the diagram too, such as DNS, identity sign-in and the deployment pipeline. If any of them is needed to serve a customer and has no copy, it belongs in the list.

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

### Key ideas
- Zonal means pinned to one zone by you; zone-redundant means spread across zones by the service.
- Zone redundancy is a tier and region feature that usually must be chosen at creation and costs more.
- Multiply availabilities along a chain; use 1 − (1 − a)² only for truly independent copies.
- The weakest, least redundant part sets the availability of the whole application.

### Key terms
- **Zonal**: pinned to one availability zone by you.
- **Zone-redundant**: spread across zones by the platform.
- **Multi-AZ**: AWS term for a standby copy in a second Availability Zone.
- **Composite SLA**: the combined availability of services used together.
- **Single point of failure**: a part whose failure takes the whole application down.
