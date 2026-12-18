# Module 4: Regions, Availability Zones and Global Infrastructure

Every cloud resource runs in a real building, and where that building is matters. It decides how fast your users get a response, what the service costs, which laws apply to your data and what happens when something breaks. This module explains regions, availability zones, region pairs, how to choose a region, and how edge locations bring content closer to users. Azure is the main example, with the AWS equivalent named where it helps.

## Lesson 1: What a region is

A **region** is a geographic area where a cloud provider runs data centres. When you create a resource you almost always choose a region, and the resource stays there unless you move it.

### Key ideas
- An Azure region is a set of data centres connected by a dedicated, low-latency network, deployed within a latency-defined area. Examples are `uksouth` (London), `northeurope` (Ireland) and `eastus` (Virginia).
- An AWS Region is a separate geographic area that contains several isolated data centre groups. Examples are `eu-west-2` (London) and `eu-west-1` (Ireland).
- Regions are independent of each other. A problem in one region should not affect another.
- Most resources are regional: a virtual machine, a disk or a storage account lives in one region. A few services are global, such as Microsoft Entra ID and AWS IAM, and are not tied to the region you pick.
- Not every service or VM size is available in every region, and prices differ between regions.
- Some regions are special: Azure Government and Azure operated by 21Vianet in China, and AWS GovCloud (US), are separate clouds with their own sign-in and rules.

### In practice
- A company in London creates its first virtual network in `uksouth` because most of its staff and customers are in the UK.
- List the Azure regions your subscription can use:

```bash
az account list-locations --query "[].{name:name, display:displayName}" --output table
```

- List the AWS Regions your account can use:

```bash
aws ec2 describe-regions --query "Regions[].RegionName" --output text
```

### Common mistakes
- Leaving the default region in a portal wizard or CLI profile without checking it.
- Assuming a service exists in every region. Check the provider's products-by-region page before you design.
- Mixing up the display name ("UK South") with the short name (`uksouth`) that the CLI and templates expect.

### Key terms
- **Region**: a geographic area where a provider runs data centres.
- **Regional resource**: a resource that exists in one chosen region.
- **Global service**: a service not tied to one region, such as Microsoft Entra ID.
- **Sovereign cloud**: a separate cloud for a government or country, with its own rules.

## Lesson 2: Availability zones and fault isolation

A region is made of more than one building. **Availability zones** let you spread a workload across separate buildings in the same region, so one failure does not take everything down.

{{visual:zones-failover}}

### Key ideas
- An availability zone is a physically separate location inside a region, with its own power, cooling and networking.
- Azure regions that support zones have at least three zones, numbered 1, 2 and 3. Not every Azure region has zones. AWS Regions have multiple Availability Zones, named like `eu-west-2a`.
- Zones in a region are connected by fast, low-latency links, so you can replicate data between them.
- A **zonal** resource is pinned to one zone you choose. A **zone-redundant** resource is spread across zones by the service, which handles failover for you.
- To survive a zone failure, run at least two copies of a workload in different zones, behind a load balancer.
- Zone names are mapped per subscription. Your "zone 1" can be a different physical zone from another subscription's "zone 1".
- Zones protect against a data centre failure, not against a whole-region outage or your own mistakes, such as deleting data.

### In practice
- A web app runs on two virtual machines, one in zone 1 and one in zone 2, behind a load balancer. If zone 1 loses power, traffic goes to the VM in zone 2.
- Create a VM in a specific zone:

```bash
az vm create --resource-group rg-web --name vm-web-1 --image Ubuntu2204 --zone 1 --admin-username azureuser --generate-ssh-keys
```

- List the Availability Zones for an AWS Region:

```bash
aws ec2 describe-availability-zones --region eu-west-2 --query "AvailabilityZones[].ZoneName" --output text
```

### Common mistakes
- Running two VMs in the same zone and calling it highly available.
- Forgetting that the data layer needs to survive a zone failure too, not just the web servers.
- Assuming zone redundancy protects against deleted data or a bad deployment. It does not.

### Key terms
- **Availability zone**: a physically separate location within a region.
- **Zonal resource**: a resource placed in one specific zone.
- **Zone-redundant**: spread across zones automatically by the service.
- **High availability**: designing so a service keeps working when a component fails.

## Lesson 3: Region pairs and disaster recovery

Zones cover a failed building. **Disaster recovery** covers a failed region, such as a large natural disaster or a major provider outage. For that you keep a copy of your workload and data in a second region.

### Key ideas
- Azure has **region pairs**: two regions in the same geography, such as UK South and UK West, or North Europe and West Europe. Where practical they are at least 300 miles apart. Not every region has a pair, and Microsoft's newer regions are generally not paired.
- Paired regions get some built-in benefits: geo-redundant storage replicates to the pair, Microsoft updates one region of a pair at a time, and in a broad outage one region of each pair is prioritised for recovery.
- AWS has no pairs. You choose any second Region and set up replication yourself, for example S3 cross-Region replication.
- Two numbers define a recovery plan. The **recovery time objective (RTO)** is how long you can be down. The **recovery point objective (RPO)** is how much recent data you can lose.
- A second region costs more, so the plan should match the business need. Backup and restore is cheapest and slowest. A fully running second region is the most expensive and fastest.
- A recovery plan you have never tested is a guess. Practise the failover.

### In practice
- A retailer replicates its database to a second region and keeps a small standby environment there. Its RPO is a few minutes and its RTO is an hour.
- Check which replication type a storage account uses (the output will show a name such as `Standard_GRS`):

```bash
az storage account show --name stwebdata01 --resource-group rg-web --query sku.name --output tsv
```

### Common mistakes
- Treating zone redundancy as disaster recovery. Zones are in one region.
- Never testing failover, then finding during a real outage that the standby cannot start.
- Assuming the paired region is automatically used. You still choose and configure what is copied.

### Key terms
- **Region pair**: two Azure regions in one geography, set up to support each other.
- **Disaster recovery**: restoring service after a region-wide failure.
- **RTO**: recovery time objective, the acceptable downtime.
- **RPO**: recovery point objective, the acceptable data loss measured in time.

## Lesson 4: Choosing a region: latency, cost and law

Picking a region is a trade-off between four things: how close it is to users, what it costs, what services it offers and where the law lets your data live.

### Key ideas
- **Latency** is the time a request takes to travel and return. It grows with distance, so a region near your users feels faster.
- **Data residency** means keeping data in a particular country or area. Rules such as the GDPR and sector or government requirements can limit where personal data may be stored or processed. Ask legal or compliance staff, and do not guess.
- **Cost** differs by region for the same service, and moving data between regions is charged. Check the provider's pricing pages for the regions you shortlist.
- **Service availability**: new services and some VM sizes reach some regions first. Confirm that everything you need exists in the region.
- **Capacity and quotas**: a new subscription has limits per region, and a popular size can be unavailable in a region at a given time.
- Companies enforce their choice with policy. Azure Policy has a built-in "Allowed locations" policy that blocks resources in other regions.
- Pick the region early. Moving a deployed workload later usually means rebuilding it.

### In practice
- A UK retailer serving UK and Irish customers with data that must stay in the UK or EU shortlists `uksouth`, `ukwest`, `northeurope` and `westeurope`. It picks `uksouth` for lowest latency, with two zones for resilience and `ukwest` as the recovery region, and records why.
- Check whether a VM size is offered in a region before committing to it:

```bash
az vm list-skus --location uksouth --size Standard_D2s --output table
```

### Common mistakes
- Choosing the cheapest region and ignoring latency or residency.
- Assuming "Europe" satisfies a rule that says "UK only". Read the requirement exactly.
- Forgetting that backups, logs and replicas can leave the region, and the residency rule still applies to them.

### Key terms
- **Latency**: the delay between sending a request and getting the response.
- **Data residency**: the requirement to keep data in a specific place.
- **Quota**: a per-subscription or per-account limit on a resource.
- **Allowed locations**: an Azure Policy that restricts which regions can be used.

## Lesson 5: Edge locations and content delivery

Even the nearest region can be far from some users. **Edge locations** are many small sites spread around the world that sit close to users and serve copies of your content.

### Key ideas
- An edge location, also called a point of presence, is a site that caches content and ends user connections near the user. It is separate from a region and does not run your virtual machines.
- A **content delivery network (CDN)** uses edge locations. The first request for a file goes to the **origin**, your server or storage. The edge stores a copy and serves later requests itself, which is faster and takes load off the origin.
- Azure's main service for this is Azure Front Door. The AWS equivalent is Amazon CloudFront.
- Content stays in the cache for a time set by its **time to live (TTL)**. After that the edge fetches a fresh copy.
- Caching suits static content such as images, scripts and downloads. Personal or fast-changing pages usually should not be cached.
- Edge services can also add HTTPS, a web application firewall and routing to the nearest healthy origin.
- If you change a file, the old version can stay cached until the TTL ends, unless you purge the cache.

### In practice
- A shop serves product images from storage in `uksouth`. With a CDN in front, a customer in Dublin gets the image from a nearby edge after the first request, and the origin handles far fewer requests.
- List CloudFront distributions in an AWS account:

```bash
aws cloudfront list-distributions --query "DistributionList.Items[].DomainName" --output text
```

### Common mistakes
- Caching pages that contain personal data, so one user sees another's content.
- Updating an image and wondering why users still see the old one. The edge is serving its cached copy.
- Thinking a CDN replaces regions and zones. It speeds up delivery and does not provide a second copy of your application.

### Key terms
- **Edge location**: a site near users that caches content and ends connections.
- **CDN**: a content delivery network, built on edge locations.
- **Origin**: the server or storage that holds the original content.
- **TTL**: time to live, how long a cached copy is kept.
