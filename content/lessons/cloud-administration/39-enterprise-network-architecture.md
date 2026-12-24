# Module 39: Enterprise Network Architecture

A handful of virtual networks is easy to manage by hand. Fifty of them, in several regions, joined to two offices, is an architecture problem. This module covers the shapes enterprises use to connect networks, how to send all outbound traffic through one firewall, how to make private names resolve from the office, how to manage many networks as groups, and how the same ideas look in AWS. The example is Contoso, a company that has grown from one web shop to an ERP system, a customer website, a head office and a regional office, all of which need to talk to each other safely.

## Lesson 1: Hub-spoke versus Azure Virtual WAN

When Contoso had one virtual network, nobody needed an architecture. Now there is a network for the ERP system, one for the public website, one for a data platform, a VPN to the head office and an ExpressRoute circuit to the data centre. If each network were connected to every other one separately, the number of links would grow much faster than the number of networks, and every new network would mean changes everywhere. This lesson shows the two patterns Azure offers for avoiding that mess, and how to choose between them.

### The problem with a full mesh

Module 32 taught you that **peering** joins two virtual networks privately, and that peering is not transitive. If network A is peered with B, and B with C, then A still cannot reach C. To let every network reach every other you would peer each pair. With four networks that is six peerings, with ten it is forty-five, and with fifty it is more than twelve hundred. Each peering is two settings to create and keep consistent. Worse, a VPN gateway or a firewall would have to be duplicated or reached through awkward routing in each network.

Enterprises therefore use a star shape: one central network that everything else connects to. The centre carries the services that all workloads share, and each workload sits in its own network at the edge. That is what the two patterns in this lesson do.

### Hub-spoke, built by you

In a **hub-spoke** design, one virtual network is the **hub**. It holds the shared services: usually a firewall, a VPN or ExpressRoute gateway for the offices, and DNS components. Each workload gets its own **spoke** virtual network, peered to the hub and to nothing else. The ERP team can then manage the ERP spoke without touching the website spoke, while the network team looks after the hub.

The hub does not make spokes reach each other automatically. Because peering is not transitive, spoke A and spoke B both being peered with the hub does not connect them. If Contoso wants the website to call the ERP system, it adds routes in each spoke that send traffic for the other spoke to a firewall or router in the hub, and the hub forwards it on. That is deliberate: the route through the firewall lets the central team inspect and restrict traffic between workloads. It also means the design needs thought about routing and firewall rules, not just about peerings.

Two peering settings matter in this design. **Allow forwarded traffic** must be on for a spoke to accept traffic that did not originate in the hub itself, such as traffic the hub's firewall forwards from another spoke. And when the hub has a VPN or ExpressRoute gateway that the spokes should share, the peering uses gateway transit: the hub side allows it and the spoke side uses the remote gateway, so the office can reach the spokes without a gateway in each of them.

You own everything in a hub-spoke network, and that is both its strength and its cost. You choose the firewall, you write the route tables and you decide the address ranges. It is cheap for a small number of networks, because peering has no hourly charge. It takes real effort to run at scale, since every new spoke needs peerings and route tables set up correctly.

### Azure Virtual WAN, managed by Microsoft

**Azure Virtual WAN** takes the same star shape and has Microsoft run the centre. The hub is called a **virtual hub**. It is a virtual network that Microsoft manages for you, and it comes with a routing service built in. You can add VPN gateways for branch offices, an ExpressRoute gateway, point-to-site gateways for remote users and, if you want, a firewall inside the hub. You join a spoke to the hub with a **hub virtual network connection**, and the spoke can then reach the branches, other spokes and, in a multi-region design, spokes behind other hubs.

The big difference is routing. The virtual hub performs transit routing between everything connected to it, so you do not write route tables to let spokes reach branches or each other. If Contoso adds a second hub in another region in the same Virtual WAN, the hubs are connected automatically and spokes in both regions can communicate. You are trading control for convenience, and you pay for it: a virtual hub and its gateways and data processing carry their own charges, which a hand-built hub of peerings does not.

Virtual WAN comes in two types, **Basic** and **Standard**. Basic supports only site-to-site VPN. Standard supports the full set, including ExpressRoute, point-to-site, transit between virtual networks and inter-hub connections, and is what the enterprise designs in this module need. Check the current documentation for the exact feature list when you plan, because it changes.

### Choosing between them

A sensible rule of thumb is to look at three things. How many branches and regions are there? How big and experienced is the network team? And how much do you want to hand-write routing? A company with a few spokes in one region, an in-house team and a wish for tight control is well served by hub-spoke. A company with many branch offices, several regions and a small network team usually saves time with Virtual WAN, because the hub does the routing that would otherwise be a long list of manual routes.

Do not choose Virtual WAN for three small networks just because it sounds more enterprise, because you will pay for managed hubs you do not need. Do not stay with hand-built routes at fifty spokes in six regions either, because the effort and the risk of errors will outgrow the savings.

### Planning the address space first

Whichever pattern you pick, address ranges are the decision that is hardest to change later. Give the hub a range that does not overlap any spoke, any office or any other hub. A virtual hub needs its own range that cannot be changed after the hub is created. Microsoft sets the minimum at a /24 and recommends a /23 or larger, because gateways and other services inside the hub use addresses. If you will put Azure Firewall in the hub, as lesson 2 describes, the minimum is a /22. Reserve more than you think you need. Overlapping ranges cannot be peered and cannot be routed together, and fixing an overlap usually means rebuilding a network. Write the plan down as a table of ranges, owners and purposes before the first deployment, and keep it where every team can read it.

### In practice

Build a customer-managed hub and spoke with peering. Each direction is a separate peering, so you run the command twice:

```bash
az network vnet peering create \
  --name hub-to-spoke-erp --resource-group rg-hub \
  --vnet-name vnet-hub --remote-vnet vnet-spoke-erp \
  --allow-vnet-access --allow-forwarded-traffic

az network vnet peering create \
  --name spoke-erp-to-hub --resource-group rg-spoke-erp \
  --vnet-name vnet-spoke-erp --remote-vnet vnet-hub \
  --allow-vnet-access --allow-forwarded-traffic
```

`--allow-vnet-access` lets the two networks talk and `--allow-forwarded-traffic` accepts traffic forwarded by something such as a firewall.

Create a Virtual WAN, a hub and a connection to a spoke:

```bash
az network vwan create \
  --name vwan-corp --resource-group rg-hub \
  --location uksouth --type Standard

az network vhub create \
  --name vhub-uks --resource-group rg-hub \
  --vwan vwan-corp --location uksouth \
  --address-prefix 10.100.0.0/23

az network vhub connection create \
  --name conn-spoke-erp --resource-group rg-hub \
  --vhub-name vhub-uks \
  --remote-vnet /subscriptions/<sub-id>/resourceGroups/rg-spoke-erp/providers/Microsoft.Network/virtualNetworks/vnet-spoke-erp
```

The `--address-prefix` is the hub's own range, which is why it must be chosen with care. The last command needs the full resource ID of the spoke network, which you can copy from the portal or read with `az network vnet show --query id`.

### Common mistakes

- Assuming spokes can reach each other because both are peered to the hub.
- Forgetting **Allow forwarded traffic** on the peering, so traffic that a hub firewall forwards is dropped.
- Picking Virtual WAN for three small networks, then paying for managed hubs that were not needed.
- Reusing address ranges between spokes or with the office, which blocks peering and routing later.

### Key ideas

- A full mesh of peerings grows far faster than the number of networks, so enterprises use a hub and spokes.
- In hub-spoke, you build and run the hub, and spoke-to-spoke traffic needs routes that send it through a firewall or router in the hub.
- Virtual WAN is a Microsoft-managed hub with built-in transit routing between spokes, branches and regions.
- Hub-spoke gives control and low cost for small designs; Virtual WAN gives scale and less routing work at a higher price.
- Plan non-overlapping address space before building anything.

### Key terms

- **Hub**: the network that holds shared services and connects the others.
- **Spoke**: a workload network joined to a hub.
- **Peering**: a direct, private link between two virtual networks. It is not transitive.
- **Virtual WAN**: a managed service that joins networks, branches and regions through virtual hubs.
- **Virtual hub**: the Microsoft-managed network at the centre of a Virtual WAN.

## Lesson 2: Centralized egress through Azure Firewall

Contoso's security team asks a simple question: which servers are talking to the internet, and what are they sending? With each spoke reaching the internet by its own default path, nobody can answer. There is no single place to log outbound connections and no single place to block a known bad site. Central egress fixes this by forcing every outbound connection through one controlled exit in the hub.

### What egress control is for

**Egress** is traffic leaving your network for the internet. Most attention goes to inbound traffic, but outbound traffic matters just as much. A server that has been compromised will usually try to contact an attacker's server to receive instructions or to send data out. If every server may connect anywhere, that call succeeds unseen. If outbound traffic must pass through a firewall that allows only known destinations, the call fails and the attempt is logged. Central egress also helps with plain administration, because the firewall's address is the single public source address that partners put in their allow lists.

### Azure Firewall and its policy

**Azure Firewall** is a managed, stateful firewall that Microsoft runs for you. Stateful means it remembers each connection it allowed, so reply traffic is allowed back automatically. You place it in the hub, in a subnet that must be named exactly `AzureFirewallSubnet` and be at least a /26. The firewall has a private address in that subnet, for example `10.0.1.4`, and one or more public addresses for traffic that goes out to the internet.

Its rules are kept in a **firewall policy**, a separate resource that can be reused across firewalls. The policy contains **rule collections** of three kinds. **DNAT rules** translate inbound traffic from a public address to a private one, for publishing a service. **Network rules** match on source, destination, port and protocol, which suits traffic that is not web traffic. **Application rules** match on **fully qualified domain names**, such as `*.windowsupdate.com`, which is how you allow web destinations by name instead of by an address that may change. Azure Firewall evaluates the kinds in that order, DNAT then network then application, and inside a kind it works by collection priority, where a lower number goes first. If nothing allows a connection, it is denied by default.

### Making traffic go through the firewall

Placing a firewall in the hub does nothing on its own, because traffic only goes where routing sends it. The tool is a **user-defined route**, or UDR, which you met in module 32. In a route table you add a route for `0.0.0.0/0`, meaning every destination not matched by a more specific route. You set its next hop type to **Virtual appliance** and the next hop address to the firewall's private IP. You then attach that route table to each spoke subnet. From that moment, a VM in the spoke that tries to reach the internet sends the packet to the firewall first.

Attachment is per subnet, so a new subnet without the route table bypasses the firewall. That is the usual way for central egress to fail quietly. A policy that requires the route table on every subnet, or a deployment template that always adds it, avoids the gap.

### What the firewall does to the traffic

For internet-bound traffic, the firewall performs **source NAT**, or SNAT: it replaces the private source address with its own public address, so the internet sees every outbound connection coming from the same place. This is convenient for allow-listing, and it has one limit. Each connection to the same destination address and port through one public address needs a different source port, and each public address has a limited supply of them. Microsoft documents 2,496 SNAT ports per public IP address for each firewall instance, so a busy estate making many connections to the same service can run out, which shows up as random connection failures. The remedies are to give the firewall more public addresses or to attach a **NAT gateway**, which provides 64,512 ports per public IP address and allocates them dynamically.

Return traffic must go back through the same firewall, because a stateful firewall drops a reply to a connection it never saw. If a route sends the reply another way, you get **asymmetric routing**, which module 32 introduced. It is the usual cause of "the firewall allows it but it still fails".

### The Virtual WAN equivalent

In a Virtual WAN you do not write the routes. You place Azure Firewall inside the virtual hub, which makes it a **secured virtual hub**, and turn on **routing intent**. Routing intent tells the hub to send internet traffic, private traffic, or both through the firewall, and it programs the routes for every connected spoke. The result matches hub-spoke with UDRs and costs less effort to maintain. The trade-off is the one from lesson 1: you accept Microsoft's routing model, so unusual designs, such as forcing only some spokes through the firewall, need a close read of what routing intent supports before you commit to it.

### Rules come before routes

One more practical point: route the traffic only once you have written the rules the workloads need. A default route to a firewall with no allow rules stops all outbound traffic, including operating system updates and monitoring agents, and the first sign of it is a ticket that says "nothing works". Start in a test spoke, write application rules for the destinations a server really uses, and watch the firewall logs to see what is denied before you extend the route to production.

### In practice

Create the route and attach it to a spoke subnet:

```bash
az network route-table create \
  --name rt-spoke-erp --resource-group rg-spoke-erp \
  --location uksouth

az network route-table route create \
  --name default-to-firewall --resource-group rg-spoke-erp \
  --route-table-name rt-spoke-erp \
  --address-prefix 0.0.0.0/0 \
  --next-hop-type VirtualAppliance \
  --next-hop-ip-address 10.0.1.4

az network vnet subnet update \
  --name snet-app --resource-group rg-spoke-erp \
  --vnet-name vnet-spoke-erp \
  --route-table rt-spoke-erp
```

The first command creates the table, the second adds the default route to the firewall at `10.0.1.4`, and the third attaches the table to the subnet.

Check what a VM actually uses by reading its effective routes:

```bash
az network nic show-effective-route-table \
  --name nic-erp01 --resource-group rg-spoke-erp --output table
```

Look for the `0.0.0.0/0` line and confirm that its next hop type is `VirtualAppliance` and the address is the firewall's.

Allow Windows Update with an application rule rather than opening port 443 to everywhere. Check the **Firewall logs** in the Log Analytics workspace (module 49) to see what was allowed and denied.

### Common mistakes

- Naming the firewall subnet anything other than `AzureFirewallSubnet`, or making it too small.
- Adding the default route but no firewall rules, so all outbound traffic stops.
- Leaving a spoke subnet without the route table, so it bypasses the firewall.
- Letting a VPN or ExpressRoute gateway advertise `0.0.0.0/0` into a spoke and override the route you set, without turning off **BGP route propagation** on that route table.

### Key ideas

- Central egress sends all outbound traffic through one firewall, so it can be inspected, logged and limited.
- Azure Firewall is a stateful managed firewall in a subnet named `AzureFirewallSubnet` of at least /26, with rules in a firewall policy.
- Rule kinds are DNAT, network and application, processed in that order and then by priority number.
- A `0.0.0.0/0` user-defined route to the firewall's private IP, attached to each spoke subnet, forces traffic through it.
- SNAT hides private addresses but can run out of ports, and return traffic must come back through the same firewall.
- Virtual WAN does the same with a secured virtual hub and routing intent.

### Key terms

- **Egress**: traffic leaving your network.
- **Firewall policy**: the reusable set of rules attached to an Azure Firewall.
- **User-defined route (UDR)**: a route you write to override the system routes.
- **Source NAT (SNAT)**: replacing a private source address with a public one on the way out.
- **Routing intent**: a Virtual WAN setting that sends traffic through a firewall in the hub.

## Lesson 3: DNS architecture with Azure DNS Private Resolver

Contoso now has private endpoints for its databases and storage, as in module 37, and a hub-spoke network that links the offices to Azure. The endpoints work in Azure. The head office, though, keeps resolving the public addresses, and a person in Azure cannot resolve `intranet.corp.example.com`, a name that exists only on the office's domain controllers. In a large network DNS is not a detail, because every other design in this module depends on names resolving to the right place from every location.

{{visual:private-resolver-inbound}}

### Who answers a DNS question in Azure

By default, a machine in a virtual network sends its DNS questions to **Azure-provided DNS**, a service reachable at the special address `168.63.129.16` from inside Azure. It resolves public names, it resolves the names of VMs in the same network and it can answer for **private DNS zones** that are linked to the network. It cannot be reached from outside Azure, which is why an office server cannot forward to it. And it knows nothing about names that exist only in your office, so a VM cannot ask it for `intranet.corp.example.com`.

Before the managed solution, the usual fix was to build a pair of DNS servers on VMs in Azure, forward to them from the office and forward from them to both Azure and the office. That works, but you patch, back up and monitor those servers forever.

### What the private resolver provides

**Azure DNS Private Resolver** is a managed service that does this forwarding without VMs. It has an inbound side and an outbound side, and the diagram shows both directions.

The **inbound endpoint** is for questions coming into Azure. It has a private IP address in a subnet of the hub, which you dedicate to it. Office DNS servers forward the names they want answered by Azure to that address. The resolver answers using Azure DNS, so it can use every private zone linked to its virtual network. The office can therefore resolve `stshopdata.blob.core.windows.net` to a private address, as long as the zone is linked to the network that holds the resolver.

The **outbound endpoint** is for questions leaving Azure. It also sits in its own dedicated subnet. What it sends and where is controlled by a **DNS forwarding ruleset**, a list of domain names with the DNS servers to ask for each. A rule such as `corp.example.com` to `192.168.10.10` sends every question for the office domain to the office's domain controller. A ruleset becomes active in a virtual network when you **link** it, and from then on machines in that network can resolve office names through ordinary Azure DNS, with no custom DNS setting on the network.

### The usual hybrid design

Putting the pieces together gives a design that appears in many Azure environments. Contoso links all its private DNS zones, such as the `privatelink` zones, to the hub network. It deploys the resolver in the hub. The office DNS servers hold conditional forwarders that send the Azure-hosted names to the inbound endpoint. The ruleset sends office domain names to the office through the outbound endpoint, and is linked to the hub and the spokes that need office names.

For spokes there are two common ways to reach the private zones. One is to link every zone to every spoke as well. The other is to set the spoke network's DNS servers to the inbound endpoint's address, or to a firewall acting as a DNS proxy, so that every question goes to the hub and the zones need linking only there. Which to choose depends on how many networks and zones you have: linking is simple but multiplies as the estate grows, and a central resolver keeps the configuration in one place but makes the hub a dependency for all DNS.

### The rule for private endpoint names

As module 37 explained, the office forwards the **public** zone name, such as `blob.core.windows.net`, to the inbound endpoint, not the `privatelink` name. The client asks for the public name, the resolver follows the alias to the `privatelink` name and finds the private address in the zone. A storage account without a private endpoint still answers with its public address, so the forwarder does no harm, but it does make the office rely on the path to the resolver. If the office should keep resolving other storage accounts directly, you can instead forward only the specific names that have private endpoints. That is more precise but needs updating whenever a new endpoint is added, so many teams accept the broader forwarder.

### Failure modes to avoid

The dedicated subnets are a design point. The inbound and outbound endpoints each need their own subnet, delegated to the resolver service, and nothing else may live in them. Reserve them in the address plan from the start, because changing a subnet that is in use is awkward.

Forwarding loops are the other classic. If the office forwards a name to Azure, and Azure's ruleset forwards the same name back to the office, the query bounces until it times out. Keep the lists of names for each direction separate: Azure names go to Azure, office names go to the office, and no domain appears in both. Finally, remember that DNS depends on the network under it. If the VPN is down, the forwarder cannot reach the resolver, so monitor both together.

### In practice

Create a resolver and its inbound endpoint. These commands are in the `dns-resolver` Azure CLI extension, which the first line installs:

```bash
az extension add --name dns-resolver

az dns-resolver create \
  --name dnspr-hub --resource-group rg-hub --location uksouth \
  --id /subscriptions/<sub-id>/resourceGroups/rg-hub/providers/Microsoft.Network/virtualNetworks/vnet-hub

az dns-resolver inbound-endpoint create \
  --dns-resolver-name dnspr-hub --name inbound --resource-group rg-hub \
  --location uksouth \
  --ip-configurations '[{"private-ip-allocation-method":"Dynamic","id":"/subscriptions/<sub-id>/resourceGroups/rg-hub/providers/Microsoft.Network/virtualNetworks/vnet-hub/subnets/snet-dns-in"}]'
```

The `--id` is the hub network the resolver belongs to, and the endpoint takes an address from the dedicated subnet `snet-dns-in`.

On the office Windows DNS server, add a conditional forwarder to the inbound endpoint's IP:

```powershell
Add-DnsServerConditionalForwarderZone `
  -Name "blob.core.windows.net" `
  -MasterServers 10.0.4.4
```

Test from an office PC. The answer should be a private address, not a public one:

```powershell
Resolve-DnsName shopdata01.blob.core.windows.net
```

### Common mistakes

- Forwarding to `168.63.129.16` from the office. That address is only reachable inside Azure.
- Forgetting to link the private DNS zone to the virtual network that holds the resolver, so the inbound endpoint returns public answers.
- Using a subnet for the endpoints that holds other resources. Endpoints need their own dedicated subnets.
- Creating a forwarding loop, where Azure forwards a name to the office and the office forwards it straight back.

### Key ideas

- Azure-provided DNS at `168.63.129.16` serves linked private zones but cannot be reached from the office and does not know office names.
- Azure DNS Private Resolver is a managed forwarder: the inbound endpoint takes questions from the office, the outbound endpoint sends Azure's questions out.
- A forwarding ruleset says which domains go to which servers, and applies to every virtual network it is linked to.
- The usual design links private zones to the hub, places the resolver there and sends spokes' DNS questions to it.
- Forward the public zone name, keep the endpoint subnets dedicated, and never forward the same name in both directions.

### Key terms

- **Azure-provided DNS**: the default resolver at `168.63.129.16`, reachable only from inside Azure.
- **Inbound endpoint**: the private IP that on-premises servers send queries to.
- **Outbound endpoint**: the exit that sends Azure queries to other DNS servers.
- **DNS forwarding ruleset**: the list of domain names and the servers they are sent to.
- **Conditional forwarder**: a DNS server setting that sends one domain's queries to a chosen server.

## Lesson 4: Azure Virtual Network Manager and IP address management

Contoso now has more than fifty virtual networks owned by a dozen teams. The network team's problem has changed: it is no longer creating a network but keeping fifty of them consistent. One team has opened RDP to the internet in its own rules. Another picked an address range that overlaps the head office. A third forgot to peer its new spoke to the hub. **Azure Virtual Network Manager**, or AVNM, manages many networks as groups from one place and addresses all three.

### Scope, groups and configurations

AVNM works from a **network manager** resource, which has a **scope**: the management group or subscriptions it is allowed to manage. Think of the scope as the boundary of its authority. Inside it, you create **network groups** and attach **configurations** to them.

A **network group** is a set of virtual networks. Membership can be **static**, where you pick networks by hand, or **dynamic**, where a condition selects them, for example every network tagged `env=prod`. Dynamic membership uses Azure Policy behind the scenes, so a new network that carries the tag joins the group by itself. That is what makes AVNM useful at scale: the group describes what the network is, and the configuration says what to do with every network of that kind.

### Connectivity configurations

A **connectivity configuration** builds a shape for the networks in a group. The two shapes are **hub-and-spoke**, which you learned in lesson 1, and **mesh**, where every network in the group can reach every other directly. AVNM creates the peerings for you, so you do not repeat the commands from lesson 1 for each spoke. When a new network is added to the group, the manager connects it automatically. For a hub-and-spoke configuration you can also choose to use the hub's gateway, so that spokes share the VPN or ExpressRoute connection.

### Security admin rules

A **security admin configuration** contains **security admin rules**. They look like network security group rules, with a priority, a direction, a protocol and ports, but they differ in two important ways. They apply across many networks at once, and they are evaluated **before** network security group (NSG) rules. A rule can **allow**, **deny** or **always allow**. An always allow rule lets the traffic through regardless of NSG rules, which suits things such as management or monitoring access, while an allow rule still lets an NSG deny the traffic later.

This gives the central team something it never had before: a control that spoke owners cannot undo. Say the security team writes a rule that denies inbound TCP 3389 from the internet. A spoke owner who adds an NSG rule that allows RDP will find that it has no effect, because the admin rule is evaluated first and denies the traffic. In module 31 you saw that NSGs belong to the workload owners. Admin rules are the guardrails above them.

### Deploying a configuration

Nothing happens when you create a configuration. A configuration takes effect only when you **deploy** it to chosen regions, and the deployment is also how you change or remove it: deploying a new version applies it, and deploying with the configuration left out of the selection removes it. This gives you a safe habit. Create the configuration, review it, deploy to a test region, check that nothing important broke, then deploy to the rest.

Broad deny rules deserve particular care. A rule that blocks a port everywhere will also block the legitimate use of that port, such as the monitoring agent or a vendor's support tool that the application depends on. Plan exceptions, test in a test group first, and have a rollback ready.

### IP address management

The third problem, overlapping ranges, is addressed by **IP address management**, or IPAM, in AVNM. Rather than letting each team choose a range, you keep a central record. You create **IP address pools**, for example the whole `10.0.0.0/8` space, split into child pools per region. When a team needs a network, it **allocates** a block of the size it needs from the right pool, and AVNM guarantees that no two allocations overlap. It can also show which allocations are in use and which blocks remain, and it can be told about ranges that exist outside Azure, such as the office, so that those are not handed out.

A tool does not replace a plan, though. Before the first network is built, decide how big the pools are, which ranges belong to the offices, and how many addresses to reserve for future regions. IPAM enforces your plan. It does not create a good one.

### What AVNM does not do

AVNM automates a design. It does not choose one, and it does not replace the need to understand the patterns in lessons 1 and 2. If you configure hub-and-spoke for networks that were never meant to be connected, AVNM does exactly what you asked, across all of them, quickly. Before applying a configuration to a group, ask the same questions you would ask for a single network: which traffic should flow between these networks, who owns them, and what happens if the configuration is deployed to the wrong group. The speed that makes AVNM valuable also makes mistakes spread quickly.

### In practice

Plan the address space before building. A simple scheme gives each region a pool and each virtual network a block sized for its needs:

```text
Corporate 10.0.0.0/8
  UK South pool  10.10.0.0/16
    hub          10.10.0.0/23
    spoke erp    10.10.2.0/24
    spoke web    10.10.3.0/24
  North Europe pool 10.20.0.0/16
```

In the portal, create a network manager, add a network group, add the spokes and create a connectivity configuration. Deploy it to the regions that hold the spokes, then check the peerings on a spoke to see the ones AVNM created.

Create a security admin rule that denies inbound TCP 3389 from `Internet`, and deploy it. Test by trying to add an NSG rule that allows RDP: the admin rule still wins.

Reserve address space for the office and for future regions before the first spoke is built.

### Common mistakes

- Creating a configuration and forgetting to deploy it, then wondering why nothing changed.
- Writing security admin rules so broad that they block management traffic or break a workload with no exception planned.
- Letting teams pick their own address ranges by hand and discovering the overlap when the VPN is built.
- Treating AVNM as a replacement for good design. It automates a design, it does not choose one.

### Key ideas

- AVNM manages many networks from one resource, within a scope of management groups or subscriptions.
- Network groups use static or dynamic membership, so a tag can bring new networks under management automatically.
- Connectivity configurations create hub-and-spoke or mesh peerings for a whole group.
- Security admin rules apply across networks and are evaluated before NSG rules, so spoke owners cannot override them.
- Nothing takes effect until you deploy a configuration to regions.
- IPAM allocates non-overlapping address blocks from pools, but only follows the plan you make.

### Key terms

- **Network manager**: the AVNM resource that holds groups and configurations for a scope.
- **Network group**: a set of virtual networks that a configuration applies to.
- **Connectivity configuration**: a hub-and-spoke or mesh design applied to a network group.
- **Security admin rule**: a central rule that is evaluated before NSG rules.
- **IPAM**: IP address management, the tracking and allocation of address space.

## Lesson 5: AWS Transit Gateway compared

Part of Contoso was acquired from a company that runs on AWS, so the network team now has to read an AWS network diagram and connect it to Azure. The vocabulary is different but the problems are the same ones from lesson 1: many networks, branch offices, and a need for a central point of control. In AWS the central building block is the **Transit Gateway**.

### The same problem in AWS

An AWS **VPC** is the equivalent of a virtual network. **VPC peering** joins two VPCs privately, and like Azure peering it is not transitive: if VPC A is peered with B, and B with C, A cannot reach C through B. A full mesh of peerings therefore has the same scaling problem as in Azure.

A **Transit Gateway**, or TGW, is a regional router that sits in the middle. Each VPC connects to it once, and the gateway forwards traffic between all the connected networks. Add a tenth VPC and you create one connection, not nine.

### Attachments

Things join a TGW through **attachments**. The kinds are a VPC, a Site-to-Site VPN, a Direct Connect gateway (the AWS counterpart of ExpressRoute), a **peering** attachment to another Transit Gateway, which can be in another region, and a Connect attachment for software-defined WAN appliances. One gateway therefore joins VPCs, offices and other regions, which is the job of a virtual hub in Azure Virtual WAN. For a VPC attachment you choose one subnet in each Availability Zone you want to use, and the gateway places a network interface in each of them.

### Route tables, association and propagation

The Transit Gateway has its own **route tables**, and this is the idea to understand properly, because it controls who can talk to whom. Each attachment is **associated** with exactly one TGW route table. That table is consulted for traffic arriving from the attachment, and it decides where the traffic goes next. An attachment can also **propagate** its own address ranges into one or more route tables, which is how the table learns that `10.1.0.0/16` is reachable through the production VPC's attachment.

With one shared table and propagation turned on for everything, every attachment can reach every other. To isolate things you use several tables. For example, production VPCs and development VPCs can each be associated with their own table, and only the shared services VPC propagates into both. Development can then reach the shared services but not production. This is the same isolation Contoso builds in Azure with route tables and security admin rules.

### The VPC's own route table

Attaching a VPC is not enough, and this is the most frequent mistake. The VPC's own route tables decide where its subnets send traffic, and the Transit Gateway does not edit them. You must add a route in each subnet's route table that points the destination range, such as `10.0.0.0/8`, to the Transit Gateway. Without it, traffic for the other networks follows the default route and goes to the internet or nowhere. A good check after attaching a VPC is to read the route table of one of its subnets and look for the line that points the other networks at the `tgw-` identifier. Do the same on the far side, because the reply traffic needs a route back through the gateway too.

### Comparing with Azure

The mapping is close, even where the names differ. A Transit Gateway corresponds to a Virtual WAN hub in its role. A VPC peering corresponds to a virtual network peering, with the same lack of transit. A VPC attachment corresponds to a hub virtual network connection. The TGW's association and propagation corresponds to Virtual WAN's route table associations and propagation. The Azure hand-built hub-spoke has no direct AWS twin, though many AWS estates build the same shape with VPCs, peering and a firewall.

Cost shapes the choice. A Transit Gateway charges per attachment per hour and per gigabyte of data it processes. VPC peering has no hourly charge, though data transfer between zones or regions is billed. A few VPCs that need to talk to each other may therefore be cheaper and simpler with peering. Always check the current figures on the AWS pricing page or in the pricing calculator rather than trusting a number from a lesson.

### Central egress and inspection

The central egress idea from lesson 2 exists in AWS too. A common design builds an **inspection VPC** that holds a firewall, either **AWS Network Firewall** or a third-party appliance, and sets routes so that traffic from the spokes goes there before it leaves or crosses to another network. When the inspection VPC contains a stateful appliance, you turn on **appliance mode** on its attachment, which keeps both directions of a flow on the same appliance. That setting solves the asymmetric routing problem you met in lesson 2.

### In practice

Create a Transit Gateway and attach a VPC. The options choose the gateway's private ASN, used by BGP, and use the default route table for association and propagation:

```bash
aws ec2 create-transit-gateway \
  --description "Corporate hub" \
  --options AmazonSideAsn=64512,DefaultRouteTableAssociation=enable,DefaultRouteTablePropagation=enable

aws ec2 create-transit-gateway-vpc-attachment \
  --transit-gateway-id tgw-0123456789abcdef0 \
  --vpc-id vpc-0123456789abcdef0 \
  --subnet-ids subnet-0123456789abcdef0
```

Point the VPC at the gateway:

```bash
aws ec2 create-route \
  --route-table-id rtb-0123456789abcdef0 \
  --destination-cidr-block 10.0.0.0/8 \
  --transit-gateway-id tgw-0123456789abcdef0
```

List the gateway's routes to see what it learned:

```bash
aws ec2 search-transit-gateway-routes \
  --transit-gateway-route-table-id tgw-rtb-0123456789abcdef0 \
  --filters "Name=state,Values=active"
```

If the list lacks a VPC's range, check that its attachment propagates into this table.

### Common mistakes

- Attaching a VPC but never adding the route in the VPC's own route table.
- Using one shared TGW route table for everything and then being unable to isolate production.
- Overlapping VPC CIDR ranges, which cannot be routed together.
- Choosing a Transit Gateway for two VPCs when peering is simpler and cheaper.

### Key ideas

- A Transit Gateway is a regional AWS router: each VPC, VPN or Direct Connect gateway connects once through an attachment.
- Each attachment is associated with one TGW route table and can propagate its routes into others, and separate tables isolate groups.
- The VPC's own route table still needs a route to the gateway.
- It is the AWS counterpart of a Virtual WAN hub, and VPC peering corresponds to virtual network peering, with no transit.
- Peering has no hourly charge while a TGW charges per attachment and per gigabyte, so small designs may prefer peering.
- Central inspection uses an inspection VPC with a firewall, and appliance mode keeps flows symmetric.

### Key terms

- **Transit Gateway**: a regional AWS router that connects many VPCs and networks.
- **Attachment**: a connection of a VPC, VPN or other network to a Transit Gateway.
- **Association**: the link between an attachment and the TGW route table it uses.
- **Propagation**: an attachment adding its routes to a TGW route table.
- **VPC peering**: a direct link between two VPCs. It is not transitive.
