# Module 63: Cloud Networking at Scale

One cloud network is easy to understand. Fifteen of them, built by different teams in different accounts, are not. This module covers how to join many cloud networks with hub-and-spoke designs, how to reach cloud services privately, why outbound traffic costs money, how to connect more than one cloud, and how Kubernetes uses networking. The ideas are the same across providers, but the names differ: a virtual network is a VPC at AWS and Google Cloud and a VNet at Azure. Prices and limits change, so check your provider's current documentation before you design anything. Addresses use private and documentation ranges.

## Lesson 1: Hub-and-spoke and transit designs

When teams each create their own cloud network, they soon need shared services, such as DNS, directory services, monitoring and a route to the data center. Connecting every network to every other creates a mess.

### Key ideas
- **Peering is one-to-one.** A peering joins two networks. Peering is not transitive in most clouds: if A peers with B and B peers with C, A still cannot reach C through B.
- **A full mesh grows fast.** Joining n networks with direct peerings needs n(n-1)/2 connections. Fifteen networks need 105.
- **Hub-and-spoke gives one center.** Each spoke network connects to a hub network only. Shared services and the route to the office live in the hub.
- **Managed transit services do the routing.** Examples are AWS Transit Gateway, Azure Virtual WAN or a hub VNet with a virtual network gateway, and Google Cloud's Network Connectivity Center. Each spoke attaches once and the service routes between attachments.
- **Route tables control who talks to whom.** Spokes can be placed in separate route domains so production cannot reach development while both still reach the shared hub.
- **Address plans must not overlap.** Two networks with the same range cannot be peered or routed together. Plan the ranges for all networks before creating them.
- **Inspection can sit in the hub.** A firewall or network virtual appliance in the hub can inspect traffic between spokes and to the internet, at the cost of added delay and money.
- **Know the limits.** Providers cap the number of attachments, routes and bandwidth per connection.

### In practice
The company has fifteen networks. The plan:

1. Allocate non-overlapping ranges from `10.0.0.0/8`, for example a `/16` for each network.
2. Create a transit hub in each region that has workloads.
3. Attach every spoke to the hub, and attach the VPN or private circuit to the office.
4. Use two route tables: one for production spokes and shared services, one for development spokes and shared services. Production and development cannot see each other.
5. Test with a ping and a traceroute from a spoke to a shared DNS server, then confirm that a production-to-development ping fails as intended.

### Common mistakes
- Assuming peering is transitive.
- Letting teams pick their own address ranges and then finding overlaps.
- Putting all spokes in one route table when they should be separate.
- Sending all traffic through a single hub firewall that has no spare capacity.
- Forgetting the cost of data processed by the transit service.

### Key terms
- **Peering**: a direct, non-transitive link between two cloud networks.
- **Hub-and-spoke**: a design where spokes connect only to a central hub.
- **Transit gateway**: a managed router that connects many networks.
- **Route domain**: a group of attachments that share routing rules.
- **Overlapping addresses**: two networks using the same IP range.

## Lesson 2: Private endpoints and DNS in the cloud

Cloud storage, databases and other services usually have public addresses. A private endpoint gives a service an address inside your own network so traffic does not cross the internet.

### Key ideas
- **Two similar features exist.** A gateway endpoint, such as AWS's for S3 and DynamoDB, adds a route to the service. An interface endpoint, often called a private endpoint (Azure Private Link, AWS PrivateLink, Google Private Service Connect), puts a network interface with a private IP in your subnet.
- **The service can then be reached privately.** Traffic goes from your network to the provider's service across the provider's backbone, and you can disable public access to the service.
- **DNS decides which address a client uses.** The service's normal name must resolve to the private IP inside your network. Without that, clients still go to the public address.
- **Private DNS zones do this.** The provider offers a private zone for the service's name. It is linked to the networks that should use it.
- **Hubs and spokes need DNS planning.** A private zone linked only to one spoke does not work for clients in other spokes. Many designs use a central DNS resolver in the hub, and conditional forwarding from the office.
- **Security groups still apply.** The endpoint's interface usually has its own network security rules, and the service also has its own access policy.
- **Endpoints cost money.** Interface endpoints are billed per hour and per gigabyte, so consolidating them in a shared network can be cheaper than one in every spoke.

### In practice
A storage account is called `appdata.blob.core.windows.net` in Azure. The steps are:

1. Create a private endpoint for the storage account in a hub subnet. It gets `10.20.4.10`.
2. Link the private DNS zone `privatelink.blob.core.windows.net` to the hub and the spokes, with an A record for `appdata` that points to `10.20.4.10`.
3. From a spoke VM run `nslookup appdata.blob.core.windows.net`. It should return `10.20.4.10`. If it returns a public address, DNS is not linked.
4. Turn off public network access on the storage account, then test again from the VM and from the internet.

### Common mistakes
- Creating the endpoint but not fixing DNS, so traffic still uses the public address.
- Linking the private zone to some networks and not others.
- Turning off public access before testing, and breaking a working application.
- Forgetting the on-premises DNS, so office users still resolve the public address.
- Creating duplicate endpoints in every network without considering cost.

### Key terms
- **Private endpoint**: a private IP in your network that reaches a cloud service.
- **Gateway endpoint**: a route-based private path to a service, available for some services.
- **Private DNS zone**: a DNS zone visible only inside linked networks.
- **Conditional forwarder**: a DNS rule that sends queries for one domain to a chosen server.
- **Backbone**: the provider's own internal network.

## Lesson 3: Egress, NAT gateways and cost

Data entering a cloud is usually free, but data leaving is not. At scale, outbound traffic is one of the largest and most surprising network costs.

### Key ideas
- **Egress is billed.** Providers charge per gigabyte for traffic to the internet, between regions and sometimes between zones. Rates change and depend on region and volume, so check the current price list.
- **Private instances need NAT to reach the internet.** A NAT gateway lets servers without public addresses start outbound connections for updates and APIs. Inbound connections from the internet are not allowed through it.
- **NAT gateways charge twice.** Typically there is an hourly charge and a charge for each gigabyte processed. A busy NAT gateway can cost more than the servers behind it.
- **Reach cloud services without NAT.** Gateway and private endpoints let servers reach storage and other services directly, which removes that traffic from the NAT gateway's bill.
- **Centralize or distribute.** One shared NAT in the hub is cheaper to run and easier to control, but it adds a path and a limit. One per spoke is simpler, but the hourly charges multiply.
- **Zones matter.** Traffic between availability zones can cost money, so a NAT gateway in one zone used by servers in another adds charges.
- **Control and log egress.** Allow lists, a proxy or a firewall in the hub reduce data theft and the risk of malware reaching out. Flow logs show who is sending what.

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

### Key terms
- **Egress**: traffic leaving a network or cloud.
- **NAT gateway**: a managed service that lets private hosts start outbound connections.
- **Flow logs**: records of the connections that cross a network interface or subnet.
- **Availability zone**: a separate data center location inside a region.
- **Allow list**: a list of destinations that are permitted.

## Lesson 4: Multi-cloud connectivity

Some companies use two or more clouds, because of acquisitions, a particular service or a risk decision. Connecting them takes planning, since each provider has its own network model.

### Key ideas
- **Start with the reason.** Multi-cloud is more complex than one cloud. Valid reasons include a merger, a service available in only one cloud, or customer requirements. "In case one cloud fails" alone is rarely worth the cost.
- **Three connection options.** An IPsec VPN over the internet is quick and cheap but varies in quality. A private circuit from each provider (such as AWS Direct Connect, Azure ExpressRoute and Google Cloud Interconnect) to a shared facility gives predictable performance. A network provider or cloud exchange can link clouds more directly.
- **Routing is BGP.** Each cloud's gateway speaks BGP, so routes are exchanged and filtered like those in other networks. Advertise summaries and filter anything unexpected.
- **Address plans must be unified.** Overlaps between clouds are common, since each team picked ranges on its own. Fix them early.
- **Egress costs apply both ways.** Traffic that leaves one cloud is billed by that cloud, so chatty applications across clouds become expensive.
- **Latency is physical.** Two clouds in the same city can be a few milliseconds apart, but regions in different places are further. An application that makes many small calls between clouds can slow down badly.
- **Keep identity and policy consistent.** Security rules, naming, tagging and logging should be built so they can be reviewed in one place.

### In practice
An office network joins a company's AWS and Azure networks. A simple design:

1. The office already has a circuit to a colocation facility.
2. In that facility, order a private circuit to each cloud.
3. Put a pair of routers in the facility that run BGP with the office, AWS and Azure.
4. Each cloud advertises its own summary: `10.10.0.0/16` for AWS and `10.20.0.0/16` for Azure.
5. Routes are filtered so each side learns only what it should.

Then test: a ping and a throughput test between a server in each cloud, measuring delay. Run the test during business hours, not only at night.

### Common mistakes
- Choosing multi-cloud without a clear reason.
- Using VPNs over the internet for traffic that needs steady performance.
- Ignoring outbound charges in both directions.
- Overlapping address ranges between clouds.
- Having one team's routers be a single point of failure.

### Key terms
- **Multi-cloud**: using more than one cloud provider.
- **Private circuit**: a dedicated connection between a site and a cloud provider.
- **Colocation facility**: a data center where several customers and providers connect.
- **Cloud exchange**: a service that links networks and clouds at a facility.
- **Summary route**: one route that stands for several smaller networks.

## Lesson 5: Kubernetes networking basics

Kubernetes runs containers on a group of machines. Its networking has its own rules, and network engineers need to know them because the cluster sits on the networks you build.

### Key ideas
- **A pod is the smallest unit.** A pod is one or more containers that share a network address. Each pod gets its own IP address.
- **The basic rule.** Every pod can reach every other pod using its IP address, without NAT, as the Kubernetes network model describes. A plugin chosen for the cluster makes this work.
- **Services give stable names.** Pods come and go and their IPs change. A Service has a fixed virtual IP and a DNS name inside the cluster, and sends traffic to the healthy pods behind it.
- **Service types.** ClusterIP is reachable only inside the cluster. NodePort opens a port on every node. LoadBalancer asks the cloud to create an external load balancer.
- **Ingress handles web traffic.** An ingress, or the newer Gateway API, routes HTTP and HTTPS requests to services by host name or path.
- **Network policies are rules for pods.** By default, all pods can talk to each other. A NetworkPolicy restricts traffic by labels and ports, if the network plugin enforces them.
- **Pod addresses use the cloud network in some designs.** In some managed services, pods get real addresses from the cloud subnet, so subnets must be large enough. In others, an overlay hides pod addresses behind the nodes. Check how your provider's service works.
- **Cluster DNS finds services.** A service named `web` in the namespace `shop` can be found as `web.shop.svc.cluster.local`.

### In practice
A team runs a web application with three pods. Commands to look at it:

```bash
kubectl get pods -o wide
kubectl get svc web -n shop
kubectl describe networkpolicy -n shop
kubectl exec -n shop deploy/web -- nslookup db.shop.svc.cluster.local
```

The first shows each pod's IP and the node it is on. The second shows the service type and its cluster IP. The last tests name resolution from inside a pod. If a request fails, check in order: the pod is running, the service has endpoints (`kubectl get endpoints web -n shop`), a network policy is not blocking it, and the cloud firewall rules allow the node ports or load balancer.

### Common mistakes
- Making the pod subnet too small and running out of addresses.
- Assuming network policies work, when the installed plugin does not enforce them.
- Exposing services with NodePort when a load balancer or ingress is the better choice.
- Choosing a pod address range that overlaps with the company network.
- Blaming the application before checking service endpoints and DNS.

### Key terms
- **Pod**: a group of containers sharing one network address.
- **Service**: a stable address and name for a set of pods.
- **Ingress**: a rule set that routes web requests to services.
- **NetworkPolicy**: a rule that limits which pods can talk to each other.
- **Overlay network**: a virtual network that carries pod traffic between nodes.
