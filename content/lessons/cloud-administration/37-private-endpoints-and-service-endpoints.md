# Module 37: Private Endpoints and Securing PaaS Access

Managed services such as databases, storage accounts and key vaults are built to be reached from anywhere, so by default they answer on a public address. That is convenient for a first test and a problem for production. This module explains why managed services have public endpoints, how service endpoints and private endpoints keep traffic on your network, why private DNS makes or breaks a private endpoint, and how to switch public access off safely.

## Lesson 1: Why PaaS services have public endpoints

A platform service runs on infrastructure the provider owns, not inside your virtual network, so it needs an address you can reach.

### Key ideas
- A **PaaS** service (module 1) such as Azure SQL Database, Azure Storage or Amazon S3 gets a **public endpoint**: a DNS name that resolves to a public IP address.
- Public does not mean open. You still need credentials, and most services have a **firewall** that limits which addresses may connect. But a service with no firewall rules or a very wide one is reachable by anyone who has a stolen key or password.
- Traffic from your VM to the service's public endpoint may leave your network's private address space, and every service in the world shares that public front door.
- Three tools reduce the exposure, from weakest to strongest: **firewall rules** (allow only listed public IPs), **service endpoints** or **gateway endpoints** (allow your subnet to reach the service over the provider's backbone) and **private endpoints** (give the service a private IP address in your network).
- The end goal for production data is usually a private endpoint and **public network access disabled**.
- The two providers use different words. Azure has service endpoints and private endpoints through **Private Link**. AWS has **gateway endpoints** (S3 and DynamoDB only) and **interface endpoints** through **AWS PrivateLink**.

### In practice
- See what a service's name resolves to from outside and from a VM. A public service returns a public address:

```powershell
Resolve-DnsName shopdata.database.windows.net
```

- Check whether a storage account allows public access:

```bash
az storage account show --resource-group rg-shop --name stshopdata \
  --query "{publicAccess:publicNetworkAccess, defaultAction:networkRuleSet.defaultAction}"
```

- A finding such as `publicAccess: Enabled` with `defaultAction: Allow` means the service accepts connections from any address. That is the starting point of this module's project.

### Common mistakes
- Assuming "managed" means "private".
- Relying on the password alone and leaving the firewall wide open.
- Opening the service to `0.0.0.0/0` to "make it work" and never closing it.
- Forgetting that every PaaS resource (storage, SQL, key vault, container registry) has its own settings.

### Key terms
- **Public endpoint**: the internet-facing address of a managed service.
- **Service firewall**: the allow list built into a managed service.
- **Attack surface**: everything an attacker can try to reach.
- **Private Link / PrivateLink**: the services that attach a managed service to your private network.

## Lesson 2: Service endpoints

A service endpoint lets a subnet reach a service over the provider's network and lets the service recognise that subnet.

### Key ideas
- In Azure, you enable a **service endpoint** on a subnet for a service type, for example `Microsoft.Storage` or `Microsoft.Sql`. Traffic from that subnet then uses the Azure backbone, and the service sees the subnet's identity instead of a public IP.
- On the service you add a **virtual network rule** that allows that subnet. Then you can set the default action to deny.
- The service **still has its public address**. A service endpoint changes the route and adds identity; it does not give the service a private IP, and it does not work from on-premises over a VPN.
- It is free and fast to set up, and it is a decent step up from IP allow lists.
- Enabling an endpoint on a subnet briefly interrupts existing connections from that subnet to the service, so do it in a quiet window.
- AWS **gateway endpoints** do the same job for S3 and DynamoDB: you add the endpoint to a route table, and traffic for the service goes to the endpoint, not the internet. There is no charge for gateway endpoints.
- Use service endpoints when private IPs or on-premises access are not needed and the service supports them. Use private endpoints for stricter designs.

### In practice
- Enable the service endpoint on the app subnet, then allow that subnet on the storage account and deny everything else:

```bash
az network vnet subnet update --resource-group rg-shop --vnet-name vnet-shop \
  --name snet-app --service-endpoints Microsoft.Storage

az storage account network-rule add --resource-group rg-shop \
  --account-name stshopdata --vnet-name vnet-shop --subnet snet-app
az storage account update --resource-group rg-shop --name stshopdata \
  --default-action Deny
```

- The AWS gateway endpoint for S3 attaches to a route table:

```bash
aws ec2 create-vpc-endpoint --vpc-id vpc-0example \
  --service-name com.amazonaws.us-east-1.s3 \
  --vpc-endpoint-type Gateway --route-table-ids rtb-0example
```

### Common mistakes
- Setting the default action to deny before adding the subnet rule, which cuts off the application.
- Expecting a service endpoint to work from the office over a VPN.
- Enabling the endpoint on the subnet but forgetting to add the rule on the service.
- Assuming the service has become private. It has the same public address as before.

### Key terms
- **Service endpoint**: a subnet setting that routes traffic to a service over the provider backbone.
- **Virtual network rule**: a service firewall rule that allows a subnet.
- **Gateway endpoint**: the AWS route-table endpoint for S3 and DynamoDB.
- **Default action**: what the service firewall does with traffic that matches no rule.

## Lesson 3: Private endpoints and Private Link

A private endpoint puts a network interface with a private IP address in your subnet, and that interface is connected to one specific managed resource.

### Key ideas
- A **private endpoint** is a network interface in your subnet with an address from your range (module 30). Connections to that address go to the one service resource it is tied to.
- Because it is a normal private address, it works from the virtual network, from **peered networks** (module 32) and from **on-premises** over a VPN or private circuit (module 36).
- It is tied to a **specific resource** (this one SQL server, not "SQL in general"). That makes it hard to copy data to a different account in the same service by mistake or on purpose.
- You choose the **sub-resource** (also called the group ID): for example `blob` or `file` for a storage account, `sqlServer` for Azure SQL. A storage account needs one endpoint per sub-resource you use.
- The endpoint can need approval if it belongs to a resource in another subscription or tenant.
- AWS **interface endpoints** work the same way: they create network interfaces in your subnets, protected by a **security group**, using **AWS PrivateLink**. Many AWS services offer them, and you can publish your own service through PrivateLink.
- Private endpoints cost an hourly charge plus a per-GB charge for data processed. Check the current pricing page.
- Network security groups (module 31) can be applied to private endpoint traffic only if the subnet's network policy setting is turned on, so check this when rules appear not to apply.

### In practice
- Create a private endpoint for an Azure SQL server in the data subnet:

```bash
SQL_ID=$(az sql server show --resource-group rg-shop --name sql-shop --query id -o tsv)
az network private-endpoint create --resource-group rg-shop --name pe-sql-shop \
  --vnet-name vnet-shop --subnet snet-data \
  --private-connection-resource-id "$SQL_ID" \
  --group-id sqlServer --connection-name pec-sql-shop
```

- Read the private IP it received:

```bash
az network private-endpoint show --resource-group rg-shop --name pe-sql-shop \
  --query "customDnsConfigs"
```

- The AWS interface endpoint for a service in a VPC:

```bash
aws ec2 create-vpc-endpoint --vpc-id vpc-0example \
  --vpc-endpoint-type Interface --service-name com.amazonaws.us-east-1.secretsmanager \
  --subnet-ids subnet-0example --security-group-ids sg-0example
```

### Common mistakes
- Creating the endpoint but leaving public access on, which leaves both doors open.
- Choosing the wrong sub-resource, so the endpoint exists and the application still cannot connect.
- Putting the endpoint in a subnet with no free addresses.
- Forgetting the private DNS part (next lesson), which is the most common reason a private endpoint "does not work".

### Key terms
- **Private endpoint**: a private-IP network interface connected to one managed resource.
- **Sub-resource / group ID**: the part of a service the endpoint reaches, such as `blob`.
- **Interface endpoint**: the AWS PrivateLink endpoint, with a security group.
- **Approval**: the owner of a resource accepting a connection from another account.

## Lesson 4: Private DNS for private endpoints

A private endpoint only helps if the service's name resolves to the private address, not the public one.

{{visual:private-dns-privatelink}}

### Key ideas
- Applications connect by name, such as `sql-shop.database.windows.net`. Without a DNS change, that name still resolves to the public address, and the traffic never uses the private endpoint.
- Azure solves this with a **private DNS zone** named after the service's special private name: for example `privatelink.database.windows.net` for SQL and `privatelink.blob.core.windows.net` for blob storage. The public name becomes an alias (a CNAME) to the `privatelink` name, and the zone returns the private IP.
- The zone must be **linked to the virtual network** so its machines use it. A zone that is not linked has no effect.
- A **DNS zone group** on the private endpoint creates and updates the record in the zone automatically.
- Machines in the office will not see the private zone. Add a **conditional forwarder** on the office DNS server to a resolver in Azure (such as Azure DNS Private Resolver) so on-premises machines get the private IP too (module 33).
- If you use your own DNS servers in the virtual network, forward the zone's names to Azure's resolver at `168.63.129.16`.
- AWS interface endpoints with **private DNS enabled** do this for you inside the VPC: the service's normal name resolves to the endpoint's private IP.
- A good test is to resolve the name from a machine inside the network. A private address (for example `10.20.3.5`) means it works; a public address means it does not.

### In practice
- Create the zone, link it to the network and attach it to the endpoint:

```bash
az network private-dns zone create --resource-group rg-shop \
  --name privatelink.database.windows.net

az network private-dns link vnet create --resource-group rg-shop \
  --zone-name privatelink.database.windows.net --name link-vnet-shop \
  --virtual-network vnet-shop --registration-enabled false

az network private-endpoint dns-zone-group create --resource-group rg-shop \
  --endpoint-name pe-sql-shop --name default \
  --private-dns-zone privatelink.database.windows.net --zone-name sql
```

- Test from a VM in the network:

```powershell
Resolve-DnsName sql-shop.database.windows.net
```

The answer should show the `privatelink` alias and a private address.

### Common mistakes
- Creating the zone but not linking it to the virtual network.
- Creating a second zone with the same name in another resource group, so records are split.
- Testing from your own laptop outside the network, seeing the public address and concluding it is broken.
- Forgetting on-premises users, who keep resolving the public address.

### Key terms
- **Private DNS zone**: a DNS zone only visible inside linked virtual networks.
- **`privatelink` name**: the special DNS name the public name points to.
- **Virtual network link**: the connection between a zone and a network.
- **Conditional forwarder**: a DNS rule that sends queries for one domain to a chosen server.

## Lesson 5: Disabling public access

The last step is turning the public door off, and proving that the application still works.

### Key ideas
- Disable public access only after the private path works. The order is: create the private endpoint, link private DNS, test from the application's subnet, then disable public access.
- In Azure SQL, set **public network access** to disabled on the server. For storage accounts, set **public network access** to disabled, and also turn off **anonymous blob access** unless you really publish files.
- Other managed services have the same switch (Key Vault, container registries, and more). Check each one.
- In AWS, an RDS database is not reached through an interface endpoint: it lives in your VPC. Make sure it is not **publicly accessible** and that its security group allows only the application's security group. For S3, use **Block Public Access** and a bucket policy that allows only your VPC endpoint.
- Keep a **break-glass** plan. After public access is off, administrators must reach the service from inside the network (a jump host, Azure Bastion or the VPN). Decide how before you switch it off.
- Use **Azure Policy** or AWS Config rules to stop new resources being created with public access, and to report existing ones. That turns a one-off fix into a standard.
- **Test and document**: the application connects, an outside connection is refused, DNS answers privately, and the change is recorded in the ticket.

### In practice
- Turn off public access on the SQL server and on the storage account:

```bash
az sql server update --resource-group rg-shop --name sql-shop \
  --enable-public-network false
az storage account update --resource-group rg-shop --name stshopdata \
  --public-network-access Disabled --allow-blob-public-access false
```

- Prove it from both sides:

```powershell
# From the app VM: should succeed
Test-NetConnection sql-shop.database.windows.net -Port 1433
# From a laptop outside the network: should fail or time out
Test-NetConnection sql-shop.database.windows.net -Port 1433
```

- Note it in the ticket: what changed, the time, how it was tested and how to roll it back.

### Common mistakes
- Disabling public access first and discovering that the private path was never working.
- Locking out the administrators who manage the service.
- Disabling public access on the database but leaving the storage account that holds its backups open.
- Declaring success from the portal setting without testing a real connection.

### Key terms
- **Public network access**: the on/off setting for a service's public endpoint.
- **Break-glass access**: a planned emergency way in when normal access is blocked.
- **Block Public Access**: the AWS S3 setting that prevents public buckets and objects.
- **Policy as guardrail**: a rule that stops or flags risky settings across a whole subscription.

## Lesson 6: Private endpoint DNS in hybrid networks

Lesson 4 fixed DNS for machines inside the virtual network. Office users and on-premises servers are a different case: their DNS servers know nothing about your private DNS zone, so they still get the public address.

### Key ideas
- A private DNS zone answers only to the virtual networks it is linked to. A query from the office never reaches it, even over a working VPN or ExpressRoute link.
- The fix is to send the office's queries for the service name to a resolver that lives in Azure and can see the zone. Azure's own resolver address, `168.63.129.16`, is reachable only from inside Azure, so the office cannot forward to it directly.
- **Azure DNS Private Resolver** is a managed service for this. Its **inbound endpoint** has a private IP address in a dedicated subnet of a virtual network; on-premises DNS servers forward to that address. Its **outbound endpoint** and **forwarding rules** do the opposite: they let Azure machines resolve office names such as `corp.example.com`.
- Link the private DNS zone (for example `privatelink.blob.core.windows.net`) to the virtual network that holds the resolver. In a hub-and-spoke design this is usually the hub network.
- On the office DNS server, create a **conditional forwarder** for the service's public zone name, for example `blob.core.windows.net` and `database.windows.net`, pointing to the inbound endpoint's IP. Microsoft's guidance is to forward the public zone name, because that is the name the application asks for; the resolver then follows the `privatelink` alias.
- Forwarding the public name sends all queries for that name to Azure, including those for storage accounts without a private endpoint. They still resolve to public addresses, so nothing breaks, but the office now depends on the forwarder path being up.
- Both sides need a route and an open path: the VPN or ExpressRoute link must carry traffic to the inbound endpoint, and network security groups and firewalls must allow DNS (UDP and TCP 53).
- In AWS the same pattern uses **Route 53 Resolver**. An **inbound endpoint** accepts queries from the office, an **outbound endpoint** with **rules** forwards queries to the office, and interface endpoints with private DNS enabled supply the private answers inside the VPC.

### In practice
- Add the conditional forwarder on a Windows Server DNS server in the office (the address is the inbound endpoint's private IP):

```powershell
Add-DnsServerConditionalForwarderZone -Name "blob.core.windows.net" `
  -MasterServers 10.10.4.4
```

- Test from an office computer, and from a machine in Azure to compare:

```powershell
Resolve-DnsName stshopdata.blob.core.windows.net
```

An office answer with a `privatelink` alias and a `10.x` address means the hybrid path works. If it still shows a public address, check the forwarder, then the zone's virtual network link, then the route to the inbound endpoint.

- Record the resolver's IP address, the forwarders and which team owns the office DNS server in the ticket, so the next change is not a surprise.

### Common mistakes
- Pointing the office forwarder at `168.63.129.16`, which the office cannot reach.
- Forgetting to link the private DNS zone to the network that holds the resolver, so the resolver answers with the public address.
- Forwarding only the `privatelink` name, which office applications never ask for.
- Testing from the office before the VPN or ExpressRoute route to the resolver exists.
- Changing the office DNS server without telling the team that owns it.

### Key terms
- **Azure DNS Private Resolver**: a managed Azure service that forwards DNS queries between Azure and other networks.
- **Inbound endpoint**: the private IP address that on-premises DNS servers forward queries to.
- **Outbound endpoint and forwarding rules**: the part that sends Azure queries for chosen domains to other DNS servers.
- **Route 53 Resolver endpoints**: the AWS equivalent, with inbound and outbound endpoints.
