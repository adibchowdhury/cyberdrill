# Module 63: Cloud Networking at Scale

One cloud network is easy to understand. Fifteen of them, built by different teams in different accounts, are not. This module covers how to join many cloud networks with hub-and-spoke designs, how to reach cloud services privately, why outbound traffic costs money, how to connect more than one cloud, and how Kubernetes uses networking. The ideas are the same across providers, but the names differ: a virtual network is a VPC at AWS and Google Cloud and a VNet at Azure. Prices and limits change, so check your provider's current documentation before you design anything. Addresses use private and documentation ranges.

## Lesson 1: Hub-and-spoke and transit designs

Picture a company called Northwind Retail. Over three years, its teams have each created their own cloud network: one for the web shop, one for payments, one for analytics, and a dozen more. Now every team needs the same shared services, such as DNS, a directory service, monitoring and a route back to the head office. The obvious fix is to connect each network to every other one, and this lesson explains why that fails and what to build instead. By the end you should be able to choose between peering and a transit hub, explain how route tables keep production and development apart, and plan address ranges so the networks can be joined at all.

### Why joining every network to every other one fails

The simplest way to connect two cloud networks is a **peering**: a direct link between two virtual networks that lets their private addresses reach each other without crossing the internet. Peering is cheap, fast and easy to set up, which makes it the first thing most teams reach for.

It has one property that surprises beginners: peering is **not transitive**. If network A is peered with B, and B is peered with C, A still cannot reach C through B. AWS documents this plainly, and the other providers' peering works the same way in practice. Each pair that must talk needs its own peering.

That rule drives the cost. Joining n networks with direct peerings needs n × (n − 1) ÷ 2 links. Three networks need 3, ten need 45 and Northwind's fifteen need 105. Every link has to be created, kept up to date as address ranges change, and checked when something breaks. Adding a sixteenth network means fifteen new peerings. This is called a **full mesh**, and it is manageable for a handful of networks and miserable for fifteen.

### How hub-and-spoke solves it

A **hub-and-spoke** design picks one network to be the center, the **hub**, and makes every other network a **spoke** that connects only to the hub. Shared services live in the hub. The link to the head office, whether a VPN or a private circuit, also ends in the hub. A new spoke needs one connection instead of fifteen, and everything it needs from the shared services is already there.

There are two ways to build the hub. The first is a hub network where you run the routing yourself, with peerings from each spoke and a router or firewall virtual machine in the middle. This works, but you carry the work of keeping it available and its routes correct. The second is a **managed transit service**, a router the provider runs for you. AWS calls its service Transit Gateway, Azure offers Virtual WAN (or a hub VNet with a virtual network gateway), and Google Cloud has Network Connectivity Center. In each, a spoke **attaches** to the service once, and the service routes between all attachments, including VPN and private-circuit attachments for the office.

Think of a railway network. Without a hub, every town needs its own track to every other town. With a hub, each town has one line to the station and changes trains there.

### Route tables decide who may talk to whom

A hub that connects everything to everything is not always what you want. Northwind's production networks should not be able to reach development networks, even though both must reach DNS and monitoring. The tool for this is the **route table**, the list of rules that tells a network where to send traffic for each destination range.

A managed transit service lets you create several route tables, often called **route domains** because each one defines a group of attachments that share routing rules. Production spokes are associated with one table that contains routes to the production spokes and the shared-services network. Development spokes use a second table with routes to development spokes and shared services. A production server sending traffic to a development address finds no route and the packet is dropped, exactly as intended. Nothing about the physical connection changed; only the routing did.

The same mechanism lets you steer traffic through an **inspection** point. If a firewall or network virtual appliance sits in the hub, you can route spoke-to-spoke and spoke-to-internet traffic through it so it can be filtered and logged. The price is added delay, extra cost and a new place where capacity can run out, so inspect the traffic that needs it rather than everything by default.

### Planning address ranges before you build

None of this works if two networks use the same addresses. A route table sends traffic for `10.1.0.0/16` to one place, so two attachments cannot both own that range. AWS refuses to peer networks whose ranges overlap, and other providers have similar rules, and a transit service cannot sensibly route to two identical destinations.

Overlaps happen because each team picked a range on its own, and many pick the same familiar default. Fixing one later means rebuilding the network, because you cannot simply renumber running servers. So agree the plan first: reserve a large block such as `10.0.0.0/8` for the whole company, hand each network a block of the same size, say a `/16`, and record the allocation in one place. Leave gaps for growth and for the networks you will acquire. Module 6 covers how prefixes and masks are written if you need a reminder.

Finally, know the limits. Providers cap the number of attachments, the number of routes a table can hold and the bandwidth of each connection, and the numbers change between services and over time. Read the current limits page before you promise a design to anyone.

### In practice

Northwind has fifteen networks. The plan:

1. Allocate non-overlapping ranges from `10.0.0.0/8`, for example a `/16` for each network.
2. Create a transit hub in each region that has workloads.
3. Attach every spoke to the hub, and attach the VPN or private circuit to the office.
4. Use two route tables: one for production spokes and shared services, one for development spokes and shared services. Production and development cannot see each other.
5. Test with a ping and a traceroute from a spoke to a shared DNS server, then confirm that a production-to-development ping fails as intended.

The last step matters as much as the first: a design that "works" is one where the allowed paths work and the forbidden paths are shown to fail.

### Common mistakes

- Assuming peering is transitive.
- Letting teams pick their own address ranges and then finding overlaps.
- Putting all spokes in one route table when they should be separate.
- Sending all traffic through a single hub firewall that has no spare capacity.
- Forgetting the cost of data processed by the transit service.

### Key ideas

- Peering joins two networks directly and is not transitive, so a full mesh of n networks needs n(n-1)/2 links.
- Hub-and-spoke connects each spoke once to a central hub that holds shared services and the route to the office.
- A managed transit service does the routing between attachments, and separate route tables keep groups such as production and development apart.
- Overlapping address ranges cannot be peered or routed together, so plan every range before building.
- Inspection in the hub adds control at the cost of delay, money and a capacity limit.

### Key terms

- **Peering**: a direct, non-transitive link between two cloud networks.
- **Hub-and-spoke**: a design where spokes connect only to a central hub.
- **Transit gateway**: a managed router that connects many networks.
- **Route domain**: a group of attachments that share routing rules.
- **Overlapping addresses**: two networks using the same IP range.

## Lesson 2: Private endpoints and DNS in the cloud

Northwind's web shop keeps its product images in a cloud storage account. By default that storage has a public address, so a server in the shop's private network reaches it by sending traffic out through the internet path and back into the provider. The data never has to leave the provider's own infrastructure, yet it is exposed on a public address that anyone could try to reach. A private endpoint fixes this by giving the service an address inside your own network. This lesson explains how it works, why DNS is the part people get wrong, and how to test it. You should finish able to build a private path to a storage account and prove that clients really use it.

### The two kinds of private path

Cloud providers offer two similar features, and mixing them up causes confusion.

A **gateway endpoint** is a route-based shortcut. You add an entry to a subnet's route table that sends traffic for a particular service straight to that service over the provider's network, with no internet gateway or NAT device needed. AWS offers this for Amazon S3 and DynamoDB only. There is no new IP address in your subnet; the service keeps its public addresses, and your route table simply sends them the short way.

An **interface endpoint**, usually called a **private endpoint**, works differently. It places a network interface in one of your subnets and gives it a private IP address from your own range. Azure calls this a Private Endpoint (built on Private Link), AWS calls it an interface endpoint (built on PrivateLink), and Google Cloud calls it Private Service Connect. Your servers now talk to a normal address such as `10.20.4.10`, and the provider carries the traffic across its **backbone**, its own internal network, to the service. Once the private path works you can switch off the service's public access, so the only way in is through your network.

### Why DNS decides whether it works

Creating the endpoint is only half the job. Your applications do not type an IP address. They use the service's normal name, for example `appdata.blob.core.windows.net`. A client asks DNS for the address of that name and connects to whatever comes back. If DNS still answers with the public address, the client ignores your private endpoint completely. The endpoint exists, costs money, and carries no traffic.

So the real task is to make the normal name resolve to the private IP inside your network and to the public address everywhere else. Azure shows how. When you create a private endpoint, Azure adds a CNAME record in public DNS that redirects `appdata.blob.core.windows.net` to `appdata.privatelink.blob.core.windows.net`. Outside your network, that second name resolves to the public address as before. Inside, you create a **private DNS zone** named `privatelink.blob.core.windows.net` with an A record, which maps a name to an address, for `appdata` pointing at `10.20.4.10`. A private DNS zone is a DNS zone that only answers networks you link to it. A client in a linked network follows the CNAME, finds the private answer and connects privately. A client anywhere else gets the public answer.

This is why the same name can mean two different addresses depending on where you ask. That is deliberate, and it is called split-horizon DNS.

### DNS in hubs, spokes and the office

A private zone only helps the networks linked to it. If Northwind links it to the hub but not to a spoke, clients in that spoke still get the public address. Link it to every network that needs it, or put a central DNS resolver in the hub and point the spokes at it.

The office needs the same care. Staff laptops on the office network use the office's DNS servers, which know nothing about the cloud's private zone. The usual fix is **conditional forwarding**: a rule on the office DNS server that sends queries for one domain, here `blob.core.windows.net`, to a resolver in the cloud hub that can see the private zone. The resolver in the hub then answers with `10.20.4.10`, and the route to that address is the VPN or circuit you built in the last lesson. Cloud providers sell managed resolvers for this job; use them rather than installing your own server unless you have a reason.

### Security, cost and where to place endpoints

A private endpoint is not a free pass. The interface in your subnet usually has its own network security rules, and the service still has its own access policy that decides who may read the data. You are adding a private route, not removing the need for permissions.

Endpoints cost money. Interface endpoints are typically billed per hour and per gigabyte processed. Fifteen spokes each with their own endpoint for the same storage account pay fifteen hourly charges. A common answer is to create one endpoint in the shared hub and let every spoke reach it through the transit service, with DNS pointing everyone at it. The trade is that all of that traffic now crosses the hub, so check that the hub can carry it.

### In practice

A storage account is called `appdata.blob.core.windows.net` in Azure. The steps are:

1. Create a private endpoint for the storage account in a hub subnet. It gets `10.20.4.10`.
2. Link the private DNS zone `privatelink.blob.core.windows.net` to the hub and the spokes, with an A record for `appdata` that points to `10.20.4.10`.
3. From a spoke VM run `nslookup appdata.blob.core.windows.net`. It should return `10.20.4.10`. If it returns a public address, DNS is not linked.
4. Turn off public network access on the storage account, then test again from the VM and from the internet.

`nslookup` asks DNS for a name and prints the address it received, which is exactly the thing you are checking. Test from the internet last: the connection should now fail, and that failure is the proof that the data is reachable only through your network.

### Common mistakes

- Creating the endpoint but not fixing DNS, so traffic still uses the public address.
- Linking the private zone to some networks and not others.
- Turning off public access before testing, and breaking a working application.
- Forgetting the on-premises DNS, so office users still resolve the public address.
- Creating duplicate endpoints in every network without considering cost.

### Key ideas

- A gateway endpoint adds a route to a service. A private endpoint puts a private IP address for the service in your subnet.
- Traffic then crosses the provider's backbone instead of the internet, and public access can be turned off.
- DNS decides whether clients use the endpoint, so the service's normal name must resolve to the private IP inside your network.
- Private DNS zones must be linked to every network that needs them, and the office needs conditional forwarding.
- Endpoints are billed, so sharing one in the hub can cost less than one per spoke.

### Key terms

- **Private endpoint**: a private IP in your network that reaches a cloud service.
- **Gateway endpoint**: a route-based private path to a service, available for some services.
- **Private DNS zone**: a DNS zone visible only inside linked networks.
- **Conditional forwarder**: a DNS rule that sends queries for one domain to a chosen server.
- **Backbone**: the provider's own internal network.

## Lesson 3: Egress, NAT gateways and cost

Northwind's finance team opens the monthly cloud invoice and finds that networking, not servers, is the surprise: a line called "NAT gateway data processed" is larger than the cost of the virtual machines behind it. Nobody changed the application. This lesson explains why cloud networking is billed the way it is, what a NAT gateway does, and how to find and reduce traffic that costs money without adding value. You will be able to read a bill with a network engineer's eye and make the design changes that lower it.

### Why leaving the cloud costs money

Providers generally charge nothing for data coming into their network and charge for data going out. Traffic leaving a network is called **egress**. Egress to the internet is billed per gigabyte. Traffic between regions is usually billed too, and between availability zones, the separate data center locations inside one region, it can be billed as well. Exact rates depend on the provider, the region and the volume, and they change, so read the current price page instead of trusting a number remembered from a blog.

The shape of the bill matters more than any single rate. A chatty application that sends large responses to the internet, a backup job that copies data to another region, or a monitoring agent shipping logs to a service in a different zone all create egress, and none of them look expensive in a design diagram. At fifteen networks the amounts add up quickly.

### What a NAT gateway does

Servers in a private subnet have no public address, so by default they cannot reach the internet. But they still need to download updates and call outside APIs. **NAT**, network address translation, solves this: a **NAT gateway** sits in a public subnet with a public address, and private servers send outbound traffic to it. The gateway replaces each server's private source address with its own public one, sends the request out, and passes the reply back to the right server. The servers can start connections out, but nothing on the internet can start a connection in, because there is no entry in the translation table for it. Module 11 explains the translation itself in detail.

In the cloud this is a managed service. AWS describes it exactly this way: instances in a private subnet can connect to services outside the VPC but external services cannot start a connection with them. The catch is the billing. A NAT gateway typically charges twice: a fee for each hour it exists and a fee for each gigabyte it processes. A gateway carrying a lot of traffic can easily cost more than the servers using it.

### Take traffic off the NAT gateway

The first question to ask of a high NAT bill is where the bytes are going. Very often the answer is "to the provider's own services": the storage account, the container registry, the queue service. That traffic does not need to cross the internet or a NAT gateway at all. A gateway endpoint or a private endpoint, from the last lesson, sends it directly over the provider's backbone, removing it from the NAT gateway's per-gigabyte charge. For the services that support it, this is often the largest single saving.

For traffic that really does go to the internet, you can decide where to put the NAT. One shared NAT gateway in the hub is cheaper to run and gives you one place to control and log outbound traffic, but it adds a path through the hub and a throughput limit. One per spoke is simpler and isolates teams, but the hourly charges multiply by the number of spokes. Zones matter too: if a NAT gateway lives in one zone and servers in another zone use it, the cross-zone traffic is billed in addition. Place a gateway in each zone that has servers when the cost of that is lower than the cross-zone charges.

### Controlling and watching outbound traffic

Egress is also a security matter. Malware that has landed on a server needs to call out to its operator, and stolen data has to leave somehow. If every server may connect anywhere, an attacker's outbound traffic looks like any other.

Restrict outbound traffic where you can. An **allow list** names the destinations that are permitted, and a proxy or a firewall in the hub can enforce it for the whole company. Turn on **flow logs**, which record the connections crossing a network interface or subnet, with source, destination, port and bytes. Flow logs answer the cost question and the security question with the same data: who is sending how much to where. Finally set an alert on a sudden rise in outbound bytes, so the first sign of a problem is a message and not the invoice.

### In practice

The monthly bill shows high NAT charges. The team investigates:

1. Turn on flow logs and group them by destination for a week.
2. They find that most bytes go to the provider's own storage service and to a container registry.
3. They add endpoints for storage and for the registry, and update route tables.
4. NAT-processed traffic drops sharply, and the next month's bill is lower.
5. They add an alert for a sudden rise in outbound bytes.

A simple estimate helps. If a NAT gateway processes 20 TB a month and the provider charges a per-gigabyte rate, multiply and compare with the cost of two private endpoints. Use the provider's calculator and current rates, not remembered numbers.

### Common mistakes

- Forgetting that NAT gateway processing is charged on top of the hourly rate.
- Sending traffic to the provider's own services through the NAT gateway.
- Putting a NAT gateway in one zone and using it from all zones.
- Not setting any alert, so the first sign is the invoice.
- Allowing all outbound traffic from every server.

### Key ideas

- Providers typically charge for egress, which is traffic leaving a network or a region, and sometimes for traffic between zones.
- A NAT gateway lets private servers start outbound connections while blocking inbound ones, and usually bills per hour and per gigabyte processed.
- Gateway and private endpoints let servers reach the provider's own services without passing through the NAT gateway.
- Where a NAT gateway sits, one shared or one per spoke, trades running cost against control and limits.
- Flow logs, allow lists and an alert on outbound volume make egress visible and controlled.

### Key terms

- **Egress**: traffic leaving a network or cloud.
- **NAT gateway**: a managed service that lets private hosts start outbound connections.
- **Flow logs**: records of the connections that cross a network interface or subnet.
- **Availability zone**: a separate data center location inside a region.
- **Allow list**: a list of destinations that are permitted.

## Lesson 4: Multi-cloud connectivity

Northwind buys a smaller company whose systems run in a different cloud. Northwind's own networks are in AWS, the acquired company's are in Azure, and both must reach the head office and each other. Joining clouds is harder than joining networks inside one, because each provider has its own network model, names and limits. This lesson explains when multi-cloud is a sensible choice, the three ways to connect clouds, how routing works across them and what the connection costs. You will be able to sketch a design and name its risks.

### Start with the reason

Using more than one cloud is more complex than using one: two sets of tools, two security models, two bills, and engineers who need to know both. So begin by asking why. Good reasons exist. A merger or acquisition brings a second cloud with it. A needed service exists in only one provider. A customer or regulator requires a particular provider or location. Weak reasons also exist. "In case one cloud fails" alone rarely justifies the cost, because the engineering needed to run one application across two providers is large, and a well-designed single-cloud system spread over several zones and regions usually reaches the availability the business needs.

Writing the reason down matters, because it decides how tightly the clouds must be connected. An acquired company that will be migrated in a year needs a quick bridge. A permanent design where two clouds exchange data all day needs something sturdier.

### Three ways to connect clouds

The cheapest and fastest is an **IPsec VPN over the internet** between a gateway in each cloud. It can be running in an hour. Its weakness is that it rides on the public internet, so delay and throughput vary and you cannot promise the application a steady level of service. Module 43 covers how IPsec tunnels work.

The second option is a **private circuit** from each provider. AWS Direct Connect, Azure ExpressRoute and Google Cloud Interconnect each connect your network to that provider over a dedicated line, usually into a **colocation facility**, a data center where many customers and providers place equipment and connect to each other. If your own routers sit in such a facility with a circuit to each cloud, traffic between the clouds passes through your routers on predictable, private paths.

The third option is to buy the connection: a **cloud exchange** or network provider that already has links to several clouds in the same facility and can connect you to them through one port. This saves ordering and managing separate circuits, at the price of depending on another company.

Many designs combine them: a private circuit for steady traffic and a VPN as a backup path.

### Routing between clouds is BGP

Each cloud's gateway speaks **BGP**, the protocol used between separately managed networks, which module 28 covers. Each side tells its neighbors which address ranges it can reach, and the neighbors add them to their route tables. This is the same technique as in any other network, so the same discipline applies. Advertise **summary routes**, single routes that stand for many smaller networks, such as `10.10.0.0/16` for all of AWS and `10.20.0.0/16` for all of Azure, rather than hundreds of small ones. Filter what you accept, so a mistake or attack on one side cannot inject routes you do not expect. And watch the route limits each service has.

All of it depends on the address plan. Overlap between clouds is very common, since each team picked ranges alone. If AWS and Azure both use `10.1.0.0/16` for different networks, BGP cannot make them reachable, and the cure is renumbering or translating addresses, both painful. Agree one company-wide plan before the first connection, as in lesson 1.

### The costs that are not obvious

Traffic that leaves a cloud is billed by that cloud as egress, in both directions. An application in AWS that calls a database in Azure on every request pays each time a response leaves Azure and each time a request leaves AWS. Chatty designs that were free inside one cloud become expensive between two.

Latency is the other cost. It is set by distance and the speed of light. Two clouds in the same city may be a few milliseconds apart, and clouds in different regions can be tens of milliseconds apart. A page that makes fifty small calls across the gap at 20 milliseconds each spends a full second just waiting. Measure the actual delay before you decide which parts of an application may sit in which cloud.

Finally, keep identity, security rules, naming, tags and logging consistent, so that a reviewer can look at both clouds in one place. Two clouds with two different sets of habits is where mistakes hide.

### In practice

An office network joins a company's AWS and Azure networks. A simple design:

1. The office already has a circuit to a colocation facility.
2. In that facility, order a private circuit to each cloud.
3. Put a pair of routers in the facility that run BGP with the office, AWS and Azure.
4. Each cloud advertises its own summary: `10.10.0.0/16` for AWS and `10.20.0.0/16` for Azure.
5. Routes are filtered so each side learns only what it should.

Then test: a ping and a throughput test between a server in each cloud, measuring delay. Run the test during business hours, not only at night. The pair of routers avoids making one team's device a single point of failure.

### Common mistakes

- Choosing multi-cloud without a clear reason.
- Using VPNs over the internet for traffic that needs steady performance.
- Ignoring outbound charges in both directions.
- Overlapping address ranges between clouds.
- Having one team's routers be a single point of failure.

### Key ideas

- Multi-cloud adds complexity, so it needs a real reason such as an acquisition, a unique service or a customer requirement.
- Clouds can be connected by an internet VPN, by private circuits through a colocation facility or through a cloud exchange.
- BGP exchanges routes between clouds, so advertise summaries and filter what you accept.
- One company-wide address plan prevents overlaps.
- Egress is billed in both directions and distance adds latency, so chatty applications suit one cloud.

### Key terms

- **Multi-cloud**: using more than one cloud provider.
- **Private circuit**: a dedicated connection between a site and a cloud provider.
- **Colocation facility**: a data center where several customers and providers connect.
- **Cloud exchange**: a service that links networks and clouds at a facility.
- **Summary route**: one route that stands for several smaller networks.

## Lesson 5: Kubernetes networking basics

Northwind's developers have moved the web shop into Kubernetes, a system that runs containers across a group of machines. A **container** is a packaged application and its dependencies, running isolated from others on the same machine. As the network engineer you are asked why one service cannot reach another, which address range the cluster needs and whether it can be firewalled. Kubernetes has its own networking rules, and they sit on top of the networks you built. This lesson teaches the model, so you can find where a connection stops. You will be able to trace a request from outside to a container and name the checks in order.

### Pods, nodes and the basic rule

A Kubernetes **cluster** is a set of machines called **nodes**, usually virtual machines in your cloud network. The smallest unit Kubernetes runs is a **pod**: one or more containers that share a single network address and can talk to each other over localhost. Each pod gets its own IP address from a range set for the cluster.

Kubernetes sets one basic rule for networking. Every pod can reach every other pod using its IP address, with no NAT in between, wherever the pods run. A **network plugin**, chosen when the cluster is built, makes this true. Some plugins give pods real addresses from your cloud subnet. Others use an **overlay network**, a virtual network where pod traffic is wrapped inside packets between nodes, which hides pod addresses from the cloud network. Which one your provider's managed service uses decides whether you must reserve a large subnet for pods, so find out before you pick ranges.

The address ranges are your concern as the network engineer. A cluster needs a range for pods and usually another for service virtual IPs, and neither may overlap with the company network, because a pod that needs to reach a database in the data center cannot tell two identical `10.x` ranges apart. Size the pod range for growth: if each node reserves a block of addresses for its pods, a cluster that scales to fifty nodes needs fifty blocks.

### Services give pods a stable address

Pods are temporary. When one fails or the application is updated, Kubernetes replaces it and the new pod has a different IP address. A client that remembered the old address would break.

A **Service** solves this. It has a fixed virtual IP address and a DNS name, and it forwards traffic to whichever healthy pods match its label selector. Clients use the service, not the pods. The list of pod addresses currently behind a service is called its **endpoints**. Kubernetes stores them in objects called EndpointSlices. If a service has no endpoints, nothing is listening, and that is a classic cause of failures.

Service types decide who can reach it. The default, ClusterIP, is reachable only inside the cluster. NodePort opens the same port on every node so outside traffic can enter through the node addresses. LoadBalancer asks the cloud to create an external load balancer pointing at the service, which is the usual choice for public applications.

### Getting web traffic in, and finding things by name

For web applications you rarely want one cloud load balancer per service. An **Ingress** is a set of rules, served by an ingress controller, that routes HTTP and HTTPS requests to services by host name or URL path. The newer Gateway API does the same job with a richer model. A single load balancer in front can then serve many applications.

Inside the cluster, DNS finds services. Kubernetes runs its own DNS server, and a service called `web` in the namespace `shop` can be found as `web.shop.svc.cluster.local`. A **namespace** is a named grouping inside a cluster. A pod in the same namespace can just use `web`. When a connection fails, whether the name resolves is the first question: a name that does not resolve points to DNS or a typo, while a name that resolves but never connects points to endpoints, policy or the network.

### Network policies: rules for pods

By default Kubernetes allows every pod to talk to every pod, and every pod to go out to anywhere. That is convenient for development and unsafe for production. A **NetworkPolicy** restricts traffic by pod labels, namespaces and ports, so you can say that only the web pods may reach the database pods on port 5432.

One warning is essential: Kubernetes itself does not enforce policies. The network plugin must support them. If you create a NetworkPolicy on a cluster whose plugin ignores it, nothing is blocked and nothing tells you. Check that your plugin enforces policies, then test a forbidden connection and watch it fail. Cloud firewall rules and security groups still apply around the cluster at the node level, so a blocked path can be a policy, a node firewall or a cloud rule.

### In practice

A team runs a web application with three pods. Commands to look at it:

```bash
kubectl get pods -o wide
kubectl get svc web -n shop
kubectl describe networkpolicy -n shop
kubectl exec -n shop deploy/web -- nslookup db.shop.svc.cluster.local
```

The first shows each pod's IP and the node it is on. The second shows the service type and its cluster IP. The third shows which policies apply in the namespace. The last runs a name lookup from inside a pod, testing cluster DNS from the pod's point of view. If a request fails, check in order: the pod is running, the service has endpoints (`kubectl get endpointslices -n shop -l kubernetes.io/service-name=web`, which lists the EndpointSlices that belong to the `web` service), a network policy is not blocking it, and the cloud firewall rules allow the node ports or load balancer.

### Common mistakes

- Making the pod subnet too small and running out of addresses.
- Assuming network policies work, when the installed plugin does not enforce them.
- Exposing services with NodePort when a load balancer or ingress is the better choice.
- Choosing a pod address range that overlaps with the company network.
- Blaming the application before checking service endpoints and DNS.

### Key ideas

- A pod is one or more containers sharing an IP address, and every pod can reach every other pod without NAT.
- A Service gives a changing set of pods a fixed virtual IP and DNS name, and its endpoints list the pods behind it.
- ClusterIP is internal, NodePort opens a port on every node and LoadBalancer asks the cloud for an external load balancer.
- An ingress routes web requests to services by host name or path.
- NetworkPolicy limits pod traffic, but only if the network plugin enforces it.

### Key terms

- **Pod**: a group of containers sharing one network address.
- **Service**: a stable address and name for a set of pods.
- **Ingress**: a rule set that routes web requests to services.
- **NetworkPolicy**: a rule that limits which pods can talk to each other.
- **Overlay network**: a virtual network that carries pod traffic between nodes.
