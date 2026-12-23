# Module 4: Regions, Availability Zones and Global Infrastructure

Every cloud resource runs in a real building, and where that building is matters. It decides how fast your users get a response, what the service costs, which laws apply to your data and what happens when something breaks. This module explains regions, availability zones, region pairs, how to choose a region, and how edge locations bring content closer to users. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: What a region is

Suppose Contoso, a retailer in London, is about to create its first virtual network in Azure. The first question the portal asks, before almost anything else, is "which region?". Pick the wrong one and customers wait longer for pages, the bill is higher, or data ends up in a country the lawyers did not approve. This lesson explains what a region is, how to read and write region names, which resources belong to one region and which do not, and how to find out where your existing resources are. By the end you should be able to produce an inventory of where everything in a subscription lives.

### From data centre to region

A single data centre is a building, and any building can lose power, flood or burn. Providers therefore do not think in single buildings. A **region** is a geographic area in which the provider runs data centres, grouped and connected so they behave like one location. Microsoft describes an Azure region as one or more data centres, usually in a large metropolitan area, joined by a high-capacity, fault-tolerant, low-latency network. In other words, the buildings are close enough together that data travels between them very quickly.

You do not buy "a data centre". You choose a region, and the provider decides which machines in it will run your resource. Contoso, serving London customers, would pick `uksouth`, the Azure region in the south of the United Kingdom. A sister company serving Dublin might pick `northeurope`, which is in Ireland. AWS uses the same idea with its own names: `eu-west-2` is London and `eu-west-1` is Ireland.

### Two names for every region

Every Azure region has a friendly **display name**, such as "UK South", and a short **name** with no spaces or capitals, such as `uksouth`. The portal shows you the display name. The command line, templates and scripts expect the short name. If you type `--location "UK South"` the CLI usually accepts it, but a script that compares text will not, so make a habit of using the short name. Region names such as `northeurope` can mislead: the name describes the direction in which the region sits within Europe and does not say that the region is in a country with that word in it. Always look up where the region really is.

### Regions are independent

Regions are built to be separate from each other. They have their own buildings, power and network connections, so a fault in one should not spread to another. That independence is useful for resilience, which the next lessons use. It is also the reason that regional resources stay where you put them. A virtual machine, a disk, a virtual network or a storage account is created in one region, and it stays there. If you want it somewhere else, you create a new one and copy the data.

A few services are **global**, which means they are not tied to the region you pick. Microsoft Entra ID, the sign-in directory, and AWS IAM, the matching service for AWS, work across the whole account. Microsoft calls such services nonregional: it runs them across two or more regions itself. When you create a user, you do not choose a region for it, although Entra ID does let you pick a broad geographic area, such as Europe, for where its data is stored. The rest of your resources, though, usually have a region, and the region is part of their identity. You will see it in the portal, in command output and in the bill.

### Why regions differ

It would be convenient if every region offered everything at the same price, but they do not. Prices for the same virtual machine differ between regions, because power, land and demand differ. Newer services and larger or newer VM sizes often appear in some regions first. Each subscription also has **quotas**, which are limits on how many of a resource you may create per region. So the region you choose has to offer the services you need, and you check that before you design, not after.

A final category is the separate clouds. Azure Government in the United States and Azure operated by 21Vianet in China are **sovereign clouds**, which are for customers in specific areas with strict data residency rules. Their regions often offer fewer services and features than the main Azure regions. AWS GovCloud (US) is the AWS equivalent. A normal commercial subscription does not simply gain access to them, so check the provider's documentation before planning to use one.

### Finding where things live

Auditing locations is a routine job. These two Azure commands list your resource groups and your resources, each with its region. A resource group is a container that holds related resources, and it has its own location, where Azure stores information about the group:

```bash
az group list --query "[].{name:name, location:location}" --output table
az resource list --query "[].{name:name, type:type, location:location}" --output table
```

The `--query` option takes a JMESPath expression, a small language for picking fields out of the JSON the CLI returns. Here it keeps three fields and renames them as columns. Be careful in one respect. A resource group's location and the location of the resources inside it can differ. A group in `uksouth` can contain a storage account in `eastus`. When an auditor asks where the data is, read the resource locations, not just the group's.

### In practice

- A company in London creates its first virtual network in `uksouth` because most of its staff and customers are in the UK.
- An auditor asks which resources are in a UK region. You run the two commands above, then mark each location as UK (`uksouth`, `ukwest`), elsewhere in the EU (such as `northeurope` or `westeurope`) or outside both.
- List the Azure regions your subscription can use, with short and display names side by side:

```bash
az account list-locations --query "[].{name:name, display:displayName}" --output table
```

- List the AWS Regions your account can use. By default this shows the Regions enabled for the account. Some newer Regions are opt-in, and `--all-regions` includes those:

```bash
aws ec2 describe-regions --query "Regions[].RegionName" --output text
```

### Common mistakes

- Leaving the default region in a portal wizard or CLI profile without checking it.
- Assuming a service exists in every region. Check the provider's products-by-region page before you design.
- Mixing up the display name ("UK South") with the short name (`uksouth`) that the CLI and templates expect.
- Reading only the resource group's location when asked where the data is.

### Key ideas

- A region is a geographic area of connected data centres. You choose one for most resources.
- Regions are independent, and regional resources stay in the region they were created in.
- A few services, such as Microsoft Entra ID and AWS IAM, are global.
- Services, VM sizes, prices and quotas differ by region.
- Resource groups and the resources inside them can have different locations.

### Key terms

- **Region**: a geographic area where a provider runs data centres.
- **Regional resource**: a resource that exists in one chosen region.
- **Global service**: a service not tied to one region, such as Microsoft Entra ID.
- **Sovereign cloud**: a separate cloud for a government or country, with its own rules.
- **Quota**: a limit on how much of a resource a subscription may create.

## Lesson 2: Availability zones and fault isolation

A region is made of more than one building, and that detail is the key to staying online when something fails. Imagine Contoso's shop runs on one virtual machine in one data centre. A power fault in that building takes the shop offline, however good the rest of the setup is. This lesson explains availability zones, which let you spread a workload across separate buildings in the same region, and what each design survives. By the end you should be able to describe a layout that keeps a web application running through the loss of a data centre.

### What a zone is

An **availability zone** is a physically separate location inside a region. Each zone has its own power, cooling and network connections, so a fault in one is unlikely to hit the others. The zones in one region are still close, joined by fast links, which means data can be copied between them almost instantly. Azure regions that support zones have at least three of them, numbered 1, 2 and 3. Not every Azure region has zones, so you check. AWS Regions have several Availability Zones too, named after the region with a letter on the end, such as `eu-west-2a`.

A small point that surprises people: zone numbers are labels per subscription. Your "zone 1" may be a different physical zone from another subscription's "zone 1", because each subscription gets its own mapping from numbers to physical zones when it is created. Older AWS accounts work the same way for names like `eu-west-2a`, and every AWS zone also has a zone ID, such as `euw2-az1`, that names the same physical location in every account. (AWS says that accounts created from November 2025 get the same mapping everywhere.) Inside one subscription the labels are consistent, which is all you need to spread your own resources.

### The failure the zones protect against

Follow the diagram. It shows a web application spread over zones, then one zone failing, and what happens to the traffic. Watch the load balancer, the piece in front that sends each incoming request to one of the healthy copies. When a zone stops responding, the load balancer notices that its copy has stopped answering and sends every new request to the copies in the surviving zones. Users may see a short delay, but the shop keeps working.

{{visual:zones-failover}}

Contoso's design therefore uses at least two copies of the web server, one in zone 1 and one in zone 2, behind a load balancer. Two copies in the same zone would not help, because a failure of that zone takes both. This is the most common mistake in the area.

### Zonal and zone-redundant services

Azure gives you two ways to use zones. With a **zonal** resource you choose the zone yourself and the resource sits in that one zone. A virtual machine is zonal: you place `vm-web-1` in zone 1 and `vm-web-2` in zone 2 and manage the pair. With a **zone-redundant** resource, the service itself spreads copies across zones and handles the failover. Some storage options, load balancers and databases can be zone-redundant. You pay somewhat more, and you do not have to design or operate the copying.

The best result comes from covering every layer. If two web servers sit in separate zones but both connect to a database in a single zone, losing that zone's database stops the site. Think of the whole chain: front end, application and data. Each part either spans zones or has a plan.

### What zones do not cover

Zones protect against the loss of one data centre in a region. They do not protect against a problem that affects the whole region, since all the zones are in it, and they do not protect against your own mistakes. If a deployment contains a bug, it is copied to every zone. If someone deletes a database, the deletion reaches every copy that is kept in step. Protection from those problems comes from backups, from keeping a copy in another region (the next lesson), and from the controls you learned about in the previous modules.

### Creating a resource in a zone

This command creates a virtual machine in zone 1:

```bash
az vm create --resource-group rg-web --name vm-web-1 --image Ubuntu2204 --zone 1 --admin-username azureuser --generate-ssh-keys
```

`--zone 1` pins the VM to the first zone. Run the command again with `--name vm-web-2 --zone 2` to place a second copy elsewhere. Not every region has zones, and the command fails if you ask for a zone where none exists. The same is true of some VM sizes, which are offered in only some zones of a region, so a failure here usually means "choose another zone or size" and not "something is broken". Image alias names change over time, so check `az vm image list` for current ones.

### In practice

- A web app runs on two virtual machines, one in zone 1 and one in zone 2, behind a load balancer. If zone 1 loses power, traffic goes to the VM in zone 2.
- When you plan a zone outage for a stakeholder, describe what happens in order: the zone fails, the load balancer's health checks stop getting answers from the copy in it, traffic moves to the other copies, and capacity in the surviving zones must be enough to carry the whole load.
- List the Availability Zones for an AWS Region:

```bash
aws ec2 describe-availability-zones --region eu-west-2 --query "AvailabilityZones[].ZoneName" --output text
```

### Common mistakes

- Running two VMs in the same zone and calling it highly available.
- Forgetting that the data layer needs to survive a zone failure too, not just the web servers.
- Assuming zone redundancy protects against deleted data or a bad deployment. It does not.
- Sizing each zone only for its share of traffic, so the survivors are overloaded during an outage.

### Key ideas

- An availability zone is a separate location in a region, with its own power, cooling and network.
- Zonal resources are placed by you, and zone-redundant resources are spread by the service.
- A load balancer sends traffic to healthy copies, and surviving zones must be able to carry the full load.
- Zones protect against a data centre failure, not against a regional outage or human error.

### Key terms

- **Availability zone**: a physically separate location within a region.
- **Zonal resource**: a resource placed in one specific zone.
- **Zone-redundant**: spread across zones automatically by the service.
- **Load balancer**: a service that spreads incoming requests over several copies of a workload.
- **High availability**: designing so a service keeps working when a component fails.

## Lesson 3: Region pairs and disaster recovery

Zones handle the failure of a building. Some events are bigger: a large storm, a long regional power or network failure, or a fault in the provider's own software that affects a whole region. These are rare, but when one happens a company with everything in that region is offline until it is fixed. The answer is **disaster recovery**: keeping a way to run your workload from a second region. This lesson explains the Azure idea of paired regions, the two numbers every recovery plan is built from, and the main strategies you can choose between. By the end you should be able to propose a recovery design that matches how much downtime a business can accept.

### The problem to solve

Imagine Contoso's shop and database are in `uksouth`, across zones. A regional failure takes all the zones down together. To keep selling, Contoso needs three things in another region: a recent copy of the data, the ability to start the application there, and a way to send customers to it. Deciding how much of that to prepare in advance is a business decision, because the more you prepare, the more it costs. Doing nothing in advance is also a choice, and for a small internal tool it can be the right one.

### Region pairs

Azure organises many regions into **region pairs**. Two regions in the same geography are linked, for example UK South with UK West, or North Europe with West Europe. Microsoft's storage documentation describes the secondary region as hundreds of miles from the primary, far enough that one disaster is unlikely to hit both. Microsoft documents some benefits of pairing. Geo-redundant storage copies your data to the pair automatically. Microsoft aims to stagger planned updates across the two regions of a pair. And if a broad outage hits a whole geography, one region in each pair is recovered first. Not every region has a pair, and Microsoft's newer regions generally do not, so check the documentation for yours.

The pair is a convenience and not a recovery plan. Azure does not move your application to the paired region for you. You still decide what to copy and set it up.

AWS has no pairs. You pick any second Region, such as `eu-west-1` as the partner for `eu-west-2`, and set up the copying yourself, for example with S3 cross-Region replication, which copies new objects from a bucket in one Region to a bucket in another.

### Two numbers that drive the design

Every recovery plan starts from two numbers that the business must choose. The **recovery time objective (RTO)** is how long the service may be unavailable. If the RTO is one hour, then after a failure the shop must be running again within an hour. The **recovery point objective (RPO)** is how much recent data you can afford to lose, measured as time. If the RPO is five minutes, then the copy in the second region may be at most five minutes behind.

The two numbers are independent. A system can have a long RTO but a short RPO: it takes a day to bring back, but nothing is lost. Ask the people who run the business, because a technician cannot choose them. A shop may accept one hour of downtime but not the loss of an hour of orders.

### Four strategies, from cheap to expensive

You can meet different RTO and RPO targets in different ways. AWS describes four common strategies (backup and restore, pilot light, warm standby and multi-site active/active), and they apply to any cloud:

| Strategy | What is running in the second region | Recovery speed (relative) | Cost |
| --- | --- | --- | --- |
| Backup and restore | Nothing, only copies of the backups | Slowest | Lowest |
| Pilot light | Data copy and a minimal core, with the rest switched off | Slow to medium | Low |
| Warm standby | A smaller, working version of the whole system | Fast | Medium |
| Active-active | A full copy that already serves customers | Fastest, close to none | Highest |

Contoso's shop might choose warm standby: its database is replicated to a second region, and a small copy of the web tier is already running there. In a failure it grows that copy and switches traffic. The cost is the small standby running all the time. A company that can accept a day of downtime would pick the cheaper pilot light or backup strategy, and one that loses money every minute offline would pay for active-active. The strategy is chosen by working back from the RTO and RPO.

### The copy of the data

For storage, the **redundancy** setting decides where copies go. Locally redundant storage (LRS) keeps copies in one data centre. Zone-redundant storage (ZRS) spreads them across zones. Geo-redundant storage (GRS) adds an asynchronous copy in the paired region, and geo-zone-redundant storage (GZRS) combines the zone and geo copies. "Asynchronous" means the second copy trails the first by a short time, so a regional failure can lose the most recent writes. That gap is your RPO in practice. You can read a storage account's setting with:

```bash
az storage account show --name stwebdata01 --resource-group rg-web --query sku.name --output tsv
```

The output is a name such as `Standard_GRS`. `Standard_LRS` would mean all copies sit in one data centre, so a fire or flood there could destroy every one of them, which matters a great deal when you read it.

### Practise the failover

A plan that nobody has tried is a guess. Standby systems fail for dull reasons: a setting was never copied, a quota in the second region is too low for the number of machines needed, or the only person who knew the steps has left. Schedule a test where you actually fail over, time it against the RTO, and write down what went wrong. Repeat it after big changes, because a recovery design that worked last year may not match the system you run today.

### In practice

- A retailer replicates its database to a second region and keeps a small standby environment there. Its RPO is a few minutes and its RTO is an hour.
- When asked "what happens if the region goes down?", answer with the plan in order: how the outage is detected, who decides to fail over, what starts in the second region, how customers are redirected, and how long it should take.
- Check which replication type a storage account uses with the `az storage account show` command above, and compare the result with the RPO the business asked for.

### Common mistakes

- Treating zone redundancy as disaster recovery. Zones are in one region.
- Never testing failover, then finding during a real outage that the standby cannot start.
- Assuming the paired region is automatically used. You still choose and configure what is copied.
- Choosing RTO and RPO as technical settings without asking the business.

### Key ideas

- Disaster recovery keeps a way to run your workload from a second region.
- Azure region pairs link two regions in one geography, usually hundreds of miles apart, but you still configure recovery. AWS has no pairs.
- RTO is acceptable downtime and RPO is acceptable data loss, both set by the business.
- Strategies run from backup and restore (cheap and slow) to active-active (expensive and fast).
- A failover you have never tested cannot be trusted.

### Key terms

- **Region pair**: two Azure regions in one geography, set up to support each other.
- **Disaster recovery**: restoring service after a region-wide failure.
- **RTO**: recovery time objective, the acceptable downtime.
- **RPO**: recovery point objective, the acceptable data loss measured in time.
- **Geo-redundant storage (GRS)**: storage that keeps an asynchronous copy in the paired region.
- **Failover**: switching from the failed system to the standby.

## Lesson 4: Choosing a region: latency, cost and law

Choosing a region looks like a drop-down menu, but it is one of the few decisions that is hard to undo. A deployed workload cannot be dragged to another region. It has to be rebuilt, and its data copied. So the choice deserves a short, structured look at four things: how close the region is to users, what it costs, what it offers, and what the law allows. This lesson works through each, then through a complete example. By the end you should be able to recommend a region with reasons, in a form a manager can approve.

### Latency: distance is time

**Latency** is the delay between sending a request and receiving the answer. A big part of it is distance, because signals in optical fibre travel at roughly two thirds of the speed of light, which works out to about 200 kilometres every millisecond. A request from London to a data centre in Sydney, 17,000 kilometres away, cannot make the round trip in less than about 170 milliseconds, however fast the servers are. Real networks add more. A page needs many round trips, so the delay is felt many times over.

For a shop whose customers are in the UK and Ireland, a region in the UK or Ireland keeps latency low. For internal tools used by a few staff, a few tens of milliseconds more may not matter and other factors can win.

### Cost and availability

The same service costs different amounts in different regions. Compare prices for the regions on your shortlist using the provider's pricing pages and calculator, and include the cost of moving data between regions, because traffic that leaves a region is charged. A design that chats constantly between two regions can cost more than its virtual machines.

Next, check that the region offers everything you need. New services and some VM sizes reach regions in stages. Capacity can also be limited: a new subscription starts with quotas per region, and a popular VM size may be temporarily unavailable somewhere. You can check a size in a region before committing:

```bash
az vm list-skus --location uksouth --size Standard_D2s --output table
```

`az vm list-skus` lists the sizes and other products offered in a location, and `--size` keeps only sizes whose name matches the partial text given. Adding `--zone` lists only the sizes that support availability zones. The table also shows restrictions, such as a size that your subscription is not allowed to use there.

### The law: data residency

**Data residency** is the requirement to keep data in a specific country or area. Rules differ between countries and sectors, and personal data of people in the European Union is covered by the GDPR, which limits transfers outside the EU unless safeguards are in place. A public body may be required to keep data in its own country. This is a question for legal or compliance staff. Do not guess at it, and never treat "Europe" as meaning "the UK" or the reverse: after Brexit, the UK is not in the EU, and a rule that says "UK only" is not met by a region in Ireland.

Residency covers more than your main database. Backups, logs, replicas and disaster recovery copies are all data. If the rule says data stays in the UK, the second region for disaster recovery must also be in the UK. For Contoso, that means `uksouth` as the main region and `ukwest` as the recovery region, not `eastus`.

### Enforce the choice

A choice that exists only in a document will be broken by the first person in a hurry. Azure Policy has a built-in "Allowed locations" policy that denies creating resources in any region you have not listed. Applied to a subscription or a resource group, it turns the decision into a rule that Azure checks. When someone tries to create a resource in an unlisted region, the request is refused with a message naming the policy, so the person learns the rule at the moment it matters. The policy only applies to resources created after it is assigned, so check what already exists with the inventory commands from the first lesson.

### A worked example

Contoso launches a shop for UK and Irish customers, and its data must stay in the UK or the EU. The shortlist is `uksouth`, `ukwest`, `northeurope` and `westeurope`. Latency favours `uksouth` for UK customers and is good for Ireland. Residency is satisfied by all four. A price check shows no large difference. The VM size the team wants is offered in `uksouth` and the region has availability zones. The recommendation: `uksouth` for the application, spread over zones 1 and 2 for resilience, with `ukwest` as the recovery region. The reasons are written down, so the next person understands the choice.

### In practice

- Recommend a region as a short ticket answer: the choice, the three reasons (latency, residency, cost) and the zone layout. For Contoso that is `uksouth`, UK customers and UK-or-EU data, two zones, and `ukwest` for recovery.
- Before you commit, check that the VM sizes you want exist in the region, using the `az vm list-skus` command above.
- Ask compliance staff in writing what the residency rule says, and attach their answer to the decision.

### Common mistakes

- Choosing the cheapest region and ignoring latency or residency.
- Assuming "Europe" satisfies a rule that says "UK only". Read the requirement exactly.
- Forgetting that backups, logs and replicas can leave the region, and the residency rule still applies to them.
- Deciding after the build is finished, when changing means rebuilding.

### Key ideas

- Latency grows with distance, so choose a region near the users.
- Cost and service availability vary by region, and moving data between regions is charged.
- Data residency rules can fix the choice, and they cover backups and replicas too.
- Azure Policy "Allowed locations" turns the decision into an enforced rule.
- Decide early and write down the reasons.

### Key terms

- **Latency**: the delay between sending a request and getting the response.
- **Data residency**: the requirement to keep data in a specific place.
- **Quota**: a per-subscription or per-account limit on a resource.
- **Allowed locations**: an Azure Policy that restricts which regions can be used.

## Lesson 5: Edge locations and content delivery

Even the nearest region can be a long way from some users. A customer in Dublin loading a shop hosted in `uksouth` is close, but a customer in Toronto is not, and every image on the page has to travel the whole distance. Providers solve this with **edge locations**: many small sites around the world that sit close to users and keep copies of your content. This lesson explains how a content delivery network works, what it speeds up, what it must not be used for, and how stale copies are removed. By the end you should be able to say when a shop needs one and what to configure.

### What an edge location is

An edge location, also called a point of presence, is a site that holds cached copies of content and ends users' network connections close to them. It is not a region. It does not run your virtual machines or hold your databases. It is a small, fast helper placed in many cities, far more of them than there are regions. The benefit is the same as in the latency discussion of the previous lesson: if the edge is in the same city as the user, the distance that each request must travel shrinks from thousands of kilometres to a few. Each edge only holds what users near it have recently asked for, so it stays small.

### How a content delivery network works

A **content delivery network (CDN)** is a service built on edge locations. Your original content lives at the **origin**, which is your web server or storage account. Follow one image through the process. A customer in Toronto asks for `/images/shoe.jpg`. The request reaches the nearest edge location. The edge does not have the file yet, so it fetches it from the origin in `uksouth`, sends it to the customer and keeps a copy. The next customer near that edge asks for the same file and gets it straight from the edge. This is much faster, and the origin handles one request instead of thousands.

In Azure, the main service for this is Azure Front Door, and in AWS it is Amazon CloudFront. Both also do more than caching: they can end the HTTPS connection near the user, route requests to the nearest healthy origin, and filter attacks with a web application firewall.

### How long a copy is kept

A cached copy does not last forever. Each file has a **time to live (TTL)**, the length of time the edge may serve its copy before it checks the origin again. The origin usually sets this with a `Cache-Control` header on the response, such as `max-age=86400` for one day, and the CDN can have its own rules. A long TTL gives better speed and fewer origin requests. A short TTL gives fresher content.

That creates the best-known problem. If you replace `shoe.jpg` with a new picture, edges that hold the old copy keep serving it until the TTL ends. You have two ways to handle that. You can **purge** the cache, which tells the edges to drop the file. Or you can give files a new name when they change, such as `shoe-v2.jpg`, so the old copy is simply never asked for again.

### What to cache and what not to

CDNs suit **static** content, which is the same for every visitor: images, style sheets, scripts, fonts and downloads. They are poor at content that differs for each user. A page showing "Welcome back, Priya" with her order history must not be served from a shared cache to another visitor. That would be a data leak. Configure such pages as not cacheable, or set the cache rules to ignore them, and test by loading the page as two different users. Pages that sit behind a sign-in are the usual suspects. A CDN can also be told to include certain headers or cookies in its cache key, so that two users never share a stored copy, but for private content the simplest safe rule is not to cache it at all.

### What a CDN does not do

A CDN speeds up delivery and takes load off the origin. It does not replace regions and zones. If the origin region is down, the edges can only serve what they have cached, and that does not include new orders. Once the TTL ends the edge will try the origin again and fail, so the cache hides an outage only for a short while. Plan for the outage in the origin's own design, and use the CDN for what it is good at. The resilience designs from the earlier lessons are still needed.

### Commands for the job

To see which CloudFront distributions an AWS account has, list their domain names:

```bash
aws cloudfront list-distributions --query "DistributionList.Items[].DomainName" --output text
```

After changing a file you can ask CloudFront to drop its cached copies. An invalidation names the paths:

```bash
aws cloudfront create-invalidation --distribution-id E1ABCDEXAMPLE --paths "/images/*"
```

On Azure Front Door, the matching action is a purge on an endpoint:

```bash
az afd endpoint purge --resource-group rg-web --profile-name fd-shop --endpoint-name shop-images --content-paths "/images/*"
```

`--content-paths` names the file or wildcard path to drop. The command comes from the Azure CLI `cdn` extension, which installs itself the first time you use it. Whichever provider you use, an invalidation is not instant, and providers may charge for large numbers of requests, so purging a few paths is better than purging everything on each release. AWS recommends versioned file names as the main approach when files change often, because it is cheaper and also beats copies cached in browsers.

### In practice

- A shop serves product images from storage in `uksouth`. With a CDN in front, a customer in Dublin gets the image from a nearby edge after the first request, and the origin handles far fewer requests.
- A designer replaces the home page banner but visitors still see the old one. Check the TTL, then purge `/images/banner.jpg`, or publish the new picture under a new file name.
- List CloudFront distributions with the command above to learn what an AWS account already uses.

### Common mistakes

- Caching pages that contain personal data, so one user sees another's content.
- Updating an image and wondering why users still see the old one. The edge is serving its cached copy.
- Thinking a CDN replaces regions and zones. It speeds up delivery and does not provide a second copy of your application.

### Key ideas

- Edge locations are many small sites near users that cache content. They are not regions.
- A CDN fetches a file from the origin once, then serves it from the edge until the TTL ends.
- Cache static content. Never cache personal or fast-changing pages in a shared cache.
- Purge the cache or rename files when content changes.
- A CDN does not replace zones, regions or disaster recovery.

### Key terms

- **Edge location**: a site near users that caches content and ends connections.
- **CDN**: a content delivery network, built on edge locations.
- **Origin**: the server or storage that holds the original content.
- **TTL**: time to live, how long a cached copy is kept.
- **Purge**: removing cached copies so the edge fetches fresh content.
