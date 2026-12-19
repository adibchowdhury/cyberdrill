# Module 39: Enterprise Network Architecture

A handful of virtual networks is easy to manage by hand. Fifty of them, in several regions, joined to two offices, is an architecture problem. This module covers the shapes enterprises use to connect networks, how to send all outbound traffic through one firewall, how to make private names resolve from the office, how to manage many networks as groups, and how the same ideas look in AWS.

## Lesson 1: Hub-spoke versus Azure Virtual WAN

Every enterprise network needs a way to join many virtual networks and the offices behind them. Azure offers two main patterns, and the choice is about how much you want to build yourself.

### Key ideas
- In **hub-spoke**, one **hub** virtual network holds the shared services (firewall, VPN or ExpressRoute gateway, DNS). Each **spoke** virtual network holds a workload and is peered to the hub. You build and maintain the hub yourself.
- Spokes do not talk to each other through the hub on their own. Peering is not transitive. To let spoke A reach spoke B you add routes that send the traffic to a firewall or router in the hub.
- **Azure Virtual WAN** is a Microsoft-managed version of the same idea. A **virtual hub** is a managed virtual network that already contains the routing service and, if you add them, VPN, ExpressRoute and point-to-site gateways. Spokes join the hub with a **hub virtual network connection**.
- A virtual hub gives you transit routing between spokes, branches and regions without hand-written route tables. Several hubs in one Virtual WAN are connected to each other automatically.
- Hub-spoke gives you full control and costs less for small designs. Virtual WAN gives you scale and less routing work, and costs more in hub and data processing charges. A common rule of thumb: many branches, many regions or a small network team point to Virtual WAN.
- Virtual WAN comes in **Basic** and **Standard** types. Only Standard supports the full set of transit routing features.

### In practice
- Build a customer-managed hub and spoke with peering. Each direction is a separate peering:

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

- Create a Virtual WAN, a hub and a connection to a spoke:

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

- Choose an address range for each hub that never overlaps any spoke, office or other hub. Changing it later is painful.

### Common mistakes
- Assuming spokes can reach each other because both are peered to the hub.
- Forgetting **Allow forwarded traffic** on the peering, so traffic that a hub firewall forwards is dropped.
- Picking Virtual WAN for three small networks, then paying for managed hubs that were not needed.
- Reusing address ranges between spokes or with the office, which blocks peering and routing later.

### Key terms
- **Hub**: the network that holds shared services and connects the others.
- **Spoke**: a workload network joined to a hub.
- **Peering**: a direct, private link between two virtual networks. It is not transitive.
- **Virtual WAN**: a managed service that joins networks, branches and regions through virtual hubs.
- **Virtual hub**: the Microsoft-managed network at the centre of a Virtual WAN.

## Lesson 2: Centralized egress through Azure Firewall

Letting every workload reach the internet directly makes outbound traffic impossible to inspect or log in one place. Central egress sends it all through one controlled exit.

### Key ideas
- **Egress** is traffic leaving your network for the internet. In a hub-spoke design you can force it through a firewall in the hub.
- **Azure Firewall** is a managed, stateful firewall. It lives in a subnet that must be named `AzureFirewallSubnet`, with at least a /26 range. Its rules are kept in a **firewall policy**.
- A **user-defined route** (UDR) with prefix `0.0.0.0/0`, next hop type **Virtual appliance** and the firewall's private IP as the next hop, sends a spoke's internet-bound traffic to the firewall. The route table is attached to each spoke subnet.
- Policy rules come in three kinds: **DNAT** rules for inbound translation, **network** rules for IP, port and protocol, and **application** rules for fully qualified domain names such as `*.windowsupdate.com`. Rules are processed in this order of kind, then by collection priority (lower number first).
- The firewall hides spoke addresses behind its own public IP address (source NAT) for internet-bound traffic. Many connections through one public IP can run out of ports, so for heavy egress a **NAT gateway** or several public IPs on the firewall are used.
- In a Virtual WAN you get the same result with a **secured virtual hub** (a hub with Azure Firewall inside) and **routing intent**, which sends internet and private traffic through the firewall without hand-written routes.
- Traffic that comes back must return through the same firewall. If it takes a different path, the stateful firewall drops it (asymmetric routing, see Module 32).

### In practice
- Create the route and attach it to a spoke subnet:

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

- Check what a VM actually uses by reading its effective routes:

```bash
az network nic show-effective-route-table \
  --name nic-erp01 --resource-group rg-spoke-erp --output table
```

- Allow Windows Update with an application rule rather than opening port 443 to everywhere. Check the **Firewall logs** in the workspace (Module 49) to see what was allowed and denied.

### Common mistakes
- Naming the firewall subnet anything other than `AzureFirewallSubnet`, or making it too small.
- Adding the default route but no firewall rules, so all outbound traffic stops.
- Leaving a spoke subnet without the route table, so it bypasses the firewall.
- Letting a VPN or ExpressRoute gateway advertise `0.0.0.0/0` into a spoke and override the route you set, without turning off **BGP route propagation** on that route table.

### Key terms
- **Egress**: traffic leaving your network.
- **Firewall policy**: the reusable set of rules attached to an Azure Firewall.
- **User-defined route (UDR)**: a route you write to override the system routes.
- **Source NAT (SNAT)**: replacing a private source address with a public one on the way out.
- **Routing intent**: a Virtual WAN setting that sends traffic through a firewall in the hub.

## Lesson 3: DNS architecture with Azure DNS Private Resolver

Private endpoints only help if names resolve to their private addresses everywhere, including the office. In a large network the DNS design decides whether that works.

{{visual:private-resolver-inbound}}

### Key ideas
- Inside a virtual network, the default DNS server is Azure-provided DNS at `168.63.129.16`. It can answer for linked **private DNS zones** but is not reachable from outside Azure, so on-premises servers cannot ask it directly.
- **Azure DNS Private Resolver** is a managed service that lets on-premises and Azure DNS talk to each other without running DNS servers on VMs.
- An **inbound endpoint** gets a private IP in a dedicated subnet. Office DNS servers forward queries to it, and it resolves them using the private DNS zones linked to its virtual network.
- An **outbound endpoint** sits in its own dedicated subnet and sends queries from Azure to other DNS servers, such as the office domain controllers. Which names go where is set in a **DNS forwarding ruleset**: for example `corp.example.com` goes to `192.168.10.10`.
- A ruleset is linked to the virtual networks that should use it. Every linked network then forwards those names without its own DNS server setting.
- The usual hybrid design: private DNS zones are linked to the hub, the resolver lives in the hub, the office forwards Azure names to the inbound endpoint, and the ruleset sends office names back through the outbound endpoint.
- For a service with a private endpoint, the office forwards the **public** zone name, for example `blob.core.windows.net`, to the inbound endpoint. The client asks for the public name, and the answer follows the `privatelink` alias to the private address.

### In practice
- Create a resolver and its inbound endpoint (these commands are in the `dns-resolver` CLI extension):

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

- On the office Windows DNS server, add a conditional forwarder to the inbound endpoint's IP:

```powershell
Add-DnsServerConditionalForwarderZone `
  -Name "blob.core.windows.net" `
  -MasterServers 10.0.4.4
```

- Test from an office PC. The answer should be a private address, not a public one:

```powershell
Resolve-DnsName shopdata01.blob.core.windows.net
```

### Common mistakes
- Forwarding to `168.63.129.16` from the office. That address is only reachable inside Azure.
- Forgetting to link the private DNS zone to the virtual network that holds the resolver, so the inbound endpoint returns public answers.
- Using a subnet for the endpoints that holds other resources. Endpoints need their own dedicated subnets.
- Creating a forwarding loop, where Azure forwards a name to the office and the office forwards it straight back.

### Key terms
- **Azure-provided DNS**: the default resolver at `168.63.129.16`, reachable only from inside Azure.
- **Inbound endpoint**: the private IP that on-premises servers send queries to.
- **Outbound endpoint**: the exit that sends Azure queries to other DNS servers.
- **DNS forwarding ruleset**: the list of domain names and the servers they are sent to.
- **Conditional forwarder**: a DNS server setting that sends one domain's queries to a chosen server.

## Lesson 4: Azure Virtual Network Manager and IP address management

At scale, the work is not creating one network but keeping fifty consistent. Azure Virtual Network Manager (AVNM) manages many networks as groups, from one place.

### Key ideas
- AVNM works on a **scope**: a management group or subscriptions it is allowed to manage. It then applies **configurations** to **network groups**.
- A **network group** is a set of virtual networks, picked by hand (static membership) or by a condition such as a tag (dynamic membership, using Azure Policy).
- A **connectivity configuration** builds the network shape for a group: **hub-and-spoke** or **mesh**. It creates the peerings for you, and new spokes that join the group are connected automatically.
- A **security admin configuration** holds **security admin rules**. They apply across many networks and are evaluated before network security group (NSG) rules. A rule can allow, deny or **always allow**, so a central team can block a risky port everywhere, such as inbound RDP from the internet, even if a spoke owner opens it in an NSG.
- Nothing takes effect until you **deploy** a configuration to the chosen regions. Deploying is also how you roll out or roll back a change.
- **IP address management (IPAM)** in AVNM keeps a record of address space. You create **IP address pools**, for example `10.0.0.0/8` split into regional pools, and **allocate** non-overlapping blocks from them to virtual networks. This prevents the overlapping ranges that block peering and VPNs.

### In practice
- Plan the address space before building. A simple scheme gives each region a pool and each virtual network a block sized for its needs:

```text
Corporate 10.0.0.0/8
  UK South pool  10.10.0.0/16
    hub          10.10.0.0/23
    spoke erp    10.10.2.0/24
    spoke web    10.10.3.0/24
  North Europe pool 10.20.0.0/16
```

- In the portal, create a network manager, add a network group, add the spokes and create a connectivity configuration. Deploy it to the regions that hold the spokes, then check the peerings on a spoke to see the ones AVNM created.
- Create a security admin rule that denies inbound TCP 3389 from `Internet`, and deploy it. Test by trying to add an NSG rule that allows RDP: the admin rule still wins.
- Reserve address space for the office and for future regions before the first spoke is built.

### Common mistakes
- Creating a configuration and forgetting to deploy it, then wondering why nothing changed.
- Writing security admin rules so broad that they block management traffic or break a workload with no exception planned.
- Letting teams pick their own address ranges by hand and discovering the overlap when the VPN is built.
- Treating AVNM as a replacement for good design. It automates a design, it does not choose one.

### Key terms
- **Network manager**: the AVNM resource that holds groups and configurations for a scope.
- **Network group**: a set of virtual networks that a configuration applies to.
- **Connectivity configuration**: a hub-and-spoke or mesh design applied to a network group.
- **Security admin rule**: a central rule that is evaluated before NSG rules.
- **IPAM**: IP address management, the tracking and allocation of address space.

## Lesson 5: AWS Transit Gateway compared

AWS solves the same problem with a different building block. Knowing both lets you read either design, and move between them.

### Key ideas
- A **Transit Gateway** (TGW) is a regional router that joins many VPCs and on-premises networks. Instead of peering every VPC to every other, each connects to the TGW once.
- Things connect to a TGW through **attachments**: VPC, Site-to-Site VPN, Direct Connect gateway, **peering** with another Transit Gateway (including across regions) and Connect (for SD-WAN appliances).
- A TGW has **route tables**. An attachment is **associated** with one route table, which decides where its traffic goes, and can **propagate** its routes into one or more tables. Separate tables let you isolate groups, for example production from development.
- VPC route tables still need a route (such as `10.0.0.0/8`) that points to the TGW. The TGW does not edit them for you.
- Compared with Azure: a TGW is close to a Virtual WAN hub, and a VPC peering is close to a virtual network peering. VPC peering is also not transitive.
- Cost differs. A TGW charges per attachment per hour and per GB of data processed. Peering has no hourly charge, which is why a few VPCs may not need a TGW. Check current prices in the pricing calculator rather than relying on figures from a lesson.
- Central egress in AWS follows the same idea: one inspection VPC with a firewall (AWS Network Firewall or a third-party appliance) and routes that send traffic there.

### In practice
- Create a Transit Gateway and attach a VPC:

```bash
aws ec2 create-transit-gateway \
  --description "Corporate hub" \
  --options AmazonSideAsn=64512,DefaultRouteTableAssociation=enable,DefaultRouteTablePropagation=enable

aws ec2 create-transit-gateway-vpc-attachment \
  --transit-gateway-id tgw-0123456789abcdef0 \
  --vpc-id vpc-0123456789abcdef0 \
  --subnet-ids subnet-0123456789abcdef0
```

- Point the VPC at the gateway:

```bash
aws ec2 create-route \
  --route-table-id rtb-0123456789abcdef0 \
  --destination-cidr-block 10.0.0.0/8 \
  --transit-gateway-id tgw-0123456789abcdef0
```

- List the gateway's routes to see what it learned:

```bash
aws ec2 search-transit-gateway-routes \
  --transit-gateway-route-table-id tgw-rtb-0123456789abcdef0 \
  --filters "Name=state,Values=active"
```

### Common mistakes
- Attaching a VPC but never adding the route in the VPC's own route table.
- Using one shared TGW route table for everything and then being unable to isolate production.
- Overlapping VPC CIDR ranges, which cannot be routed together.
- Choosing a Transit Gateway for two VPCs when peering is simpler and cheaper.

### Key terms
- **Transit Gateway**: a regional AWS router that connects many VPCs and networks.
- **Attachment**: a connection of a VPC, VPN or other network to a Transit Gateway.
- **Association**: the link between an attachment and the TGW route table it uses.
- **Propagation**: an attachment adding its routes to a TGW route table.
- **VPC peering**: a direct link between two VPCs. It is not transitive.
