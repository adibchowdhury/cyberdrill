# Module 37: Private Endpoints and Securing PaaS Access

Managed services such as databases, storage accounts and key vaults are built to be reached from anywhere, so by default they answer on a public address. That is convenient for a first test and a problem for production. This module explains why managed services have public endpoints, how service endpoints and private endpoints keep traffic on your network, why private DNS makes or breaks a private endpoint, and how to switch public access off safely. The example throughout is Contoso Shop, the small web shop from earlier modules, which keeps its orders in an Azure SQL database and its product images in a storage account.

## Lesson 1: Why PaaS services have public endpoints

Contoso Shop's web servers run in a virtual network called `vnet-shop`. You built that network in module 30, and you know that a virtual machine in it gets a private address and is invisible to the internet unless you give it a public one. Now the shop needs a database. The team creates an Azure SQL logical server named `sql-shop` and a storage account named `stshopdata`. Within a minute both exist and both work. Yet neither was placed inside `vnet-shop`. This lesson explains why, and what that means for security, because it is the starting point for everything else in the module.

### Where a managed service actually runs

In module 1 you met the idea of platform as a service, or **PaaS**: the provider runs the servers, the operating system and the service software, and you only use the result. When you create a virtual machine, you choose a subnet and the machine gets a network card in it. A PaaS service is different. Azure SQL Database, Azure Storage and Amazon S3 run on large fleets of machines that the provider operates for thousands of customers at once. Those machines live in the provider's own network, not in yours. You cannot plug a network cable from your subnet into them.

The service still has to be reachable by the application that uses it, and the simplest design is to give it an address on the public internet. Every one of these services therefore has a **public endpoint**: a DNS name that resolves to a public IP address. For the shop's database the name is `sql-shop.database.windows.net`, and for the storage account it is `stshopdata.blob.core.windows.net`. When the web server connects to the database, the connection goes to that public address, even though both ends are inside the same cloud provider.

You can see this for yourself. From any computer, ask DNS for the name and you get a public address back, as in the practice section below. That one fact explains most of what follows.

### Public does not mean open

It would be wrong to conclude that a public endpoint is wide open to everyone. To read data from the shop's database an attacker would still need a valid login. To read a blob in the storage account they would need a key, a signed link or a sign-in with the right permissions. Authentication and authorisation, which you studied in the identity modules, still apply on every request.

The service also has its own **firewall**. This is a list built into the service that says which source addresses may connect at all. If the list is empty or the setting is "deny by default", a connection from an unlisted address is refused before any password is checked. The setting that decides what happens to a connection that matches no rule is the **default action**: allow or deny.

So the real question is not "can anyone connect?" but "how many people could even try?" With the default action set to allow, the answer is everyone on the internet. A leaked connection string in a public code repository, a key pasted into a chat, or a reused password is then enough, because nothing else stands between the thief and the data. With the default action set to deny and a short allow list, the same leaked secret is useless from anywhere except the listed places. Security teams call the total set of things an attacker can try to reach the **attack surface**, and the aim of this module is to shrink it.

### Three ways to reduce the exposure

There are three tools, and it helps to see them as steps on a ladder.

The first is the service's own **firewall rules**. You list the public IP addresses that may connect, for example the office's public address and the address of the shop's outbound gateway, and deny the rest. This is easy and free, but it has limits. It only works if the callers have stable public addresses, and traffic still crosses the public internet's address space. In Azure Storage there is a second limit that surprises people: IP rules do not apply to requests from virtual machines in the same Azure region as the storage account, because Azure carries that traffic over private addresses that a public rule cannot match. For those callers you need one of the next two tools.

The second is a **service endpoint** in Azure, or a **gateway endpoint** in AWS. It lets a particular subnet reach the service over the provider's own backbone network and lets the service recognise that subnet, so you can allow the subnet instead of a list of IP addresses. The next lesson covers it.

The third is a **private endpoint**, which gives the service a private IP address inside your own subnet. Calls to the database then look like calls to any other machine in the network. Lessons 3 to 6 cover it, together with the DNS work that it needs. For production data this is usually the destination: a private endpoint, with the public endpoint switched off.

The two providers name these tools differently, and you should know both vocabularies. Azure has service endpoints and private endpoints, which use a technology called **Private Link**. AWS has **gateway endpoints**, which exist only for S3 and DynamoDB, and **interface endpoints**, which use **AWS PrivateLink** and cover many more services.

### Why this matters for the shop

Imagine the shop's launch checklist. The team created the storage account with defaults, so its network setting is "enabled from all networks". A developer pasted the storage account key into a script and pushed it to a public repository. Within hours automated scanners that watch public repositories for keys will find it. If the storage firewall allows all networks, the key works from anywhere and the product data, and any customer exports kept in the same account, can be read or deleted. If the firewall had been set to deny, the key would have been worthless from outside the shop's network. The key still needs rotating, but the damage is contained by a network setting that costs nothing.

That is the case for treating the network setting of every managed resource as part of its configuration, not an afterthought. Every PaaS resource, whether storage, SQL, Key Vault or a container registry, has its own switch, so each one has to be checked individually.

### In practice

See what a service's name resolves to. From a laptop or a VM, a public service returns a public address:

```powershell
Resolve-DnsName sql-shop.database.windows.net
```

The output lists the name, a record type and an address. A public address, one outside the private ranges you met in module 30, confirms that the service is using its public endpoint. A private address starting with `10.` would mean a private endpoint is already in place.

Check whether a storage account allows public access. The `--query` part picks out two fields from the long JSON answer:

```bash
az storage account show --resource-group rg-shop --name stshopdata \
  --query "{publicAccess:publicNetworkAccess, defaultAction:networkRuleSet.defaultAction}"
```

A finding such as `publicAccess: Enabled` with `defaultAction: Allow` means the service accepts connections from any address. That is the starting point of this module's project: write down what is exposed, then close each door in turn.

### Common mistakes

- Assuming "managed" means "private". Managed means the provider runs it, nothing more.
- Relying on the password alone and leaving the firewall wide open, so that one leaked secret is a full breach.
- Opening the service to `0.0.0.0/0` (every address) to "make it work" and never closing it again.
- Forgetting that every PaaS resource has its own network settings, and fixing the database while the storage account stays open.

### Key ideas

- PaaS services run in the provider's network, so they have a public endpoint: a DNS name that resolves to a public IP address.
- Public does not mean open, because credentials and the service firewall still apply, but a wide-open firewall leaves a stolen secret as the only barrier.
- The ladder of protection is firewall rules, then service or gateway endpoints, then private endpoints.
- For production data the goal is usually a private endpoint with public network access disabled.
- Azure uses service endpoints and Private Link; AWS uses gateway endpoints and PrivateLink interface endpoints.

### Key terms

- **Public endpoint**: the internet-facing address of a managed service.
- **Service firewall**: the allow list built into a managed service.
- **Default action**: what the service firewall does with a connection that matches no rule.
- **Attack surface**: everything an attacker can try to reach.
- **Private Link / PrivateLink**: the services that attach a managed service to your private network.

## Lesson 2: Service endpoints

The shop's team wants to stop accepting connections to the storage account from the whole internet, but only the web servers in the `snet-app` subnet need it. Listing the web servers' public addresses does not work, because inside Azure those servers reach the storage account over private addresses that a public IP rule cannot match. A **service endpoint** solves this directly: it lets a subnet reach a service over Azure's backbone network and lets the service recognise exactly which subnet is calling.

### What a service endpoint changes

Without a service endpoint, a request from a VM in `snet-app` to `stshopdata.blob.core.windows.net` leaves the VM with its private address as the source. On the way out, Azure hides that private address behind a shared public one, and the storage service sees only that anonymous public address. It has no way to tell the shop's server from anyone else's.

When you enable a service endpoint for a service type on a subnet, two things change. The route for that service's address ranges is updated, so traffic from the subnet goes over the Azure backbone instead of through the general internet path. And the traffic now carries the identity of the subnet, so the service can see "this call came from `snet-app` in `vnet-shop`". The service type is a name such as `Microsoft.Storage` or `Microsoft.Sql`, and one subnet can have several.

Notice what has not changed. The service keeps its public address, and the name still resolves to the same public IP. The endpoint changes the route and adds identity. It does not put anything new into your subnet and it does not make the service private.

### The two halves of the setup

A service endpoint has a half on the network and a half on the service, and both have to be done.

On the subnet, you enable the endpoint for the service type. On the service, you add a **virtual network rule** that allows that subnet. Only then do you set the service's default action to deny. If you reverse the order and switch to deny first, the application loses access for the time between the two steps. If you do the subnet half and forget the service half, nothing seems to change, because the service's firewall is still wide open.

After this the storage account accepts connections from `snet-app` and refuses everyone else, including a thief with a leaked key who connects from home. Administrators can still allow an extra public address, for example the office, with an ordinary IP rule.

### What service endpoints cannot do

Three limits decide when this tool is the right one.

First, it works only for traffic that starts in the subnet. A user in the office who connects through a VPN, a link you studied in module 36, is not in that subnet, and the service sees the office's address, not the subnet's identity. Service endpoints therefore do not extend to on-premises networks, which is the biggest reason people move on to private endpoints.

Second, the service stays on its public address, so any tool that reports "this resource has a public endpoint" keeps reporting it. Compliance rules that demand no public endpoint at all cannot be met with service endpoints alone.

Third, the endpoint covers a service type in general: the whole of Azure Storage in the region, not one account. A compromised server in the subnet could in principle copy data to a different storage account that belongs to an attacker, because the subnet is allowed to talk to storage in general. A private endpoint, as the next lesson shows, ties access to one specific resource.

Enabling an endpoint on a subnet that is in use has two side effects. The source address of the subnet's traffic to the service switches from a public address to the subnet's private address, so any existing service firewall rule that allowed those servers by their Azure public IP address stops matching. Add the virtual network rule before you rely on the endpoint. Microsoft also warns of a temporary interruption to existing connections while the route changes, so do it in a quiet window, not at the busiest time of the shop's day.

### The AWS equivalent

In AWS the same idea is a **gateway endpoint**, available for S3 and DynamoDB only. You create the endpoint in the VPC and attach it to one or more route tables. A route is added that sends traffic for the service's address ranges to the endpoint, so S3 calls from those subnets stay on Amazon's network instead of going through an internet or NAT gateway. A gateway endpoint costs nothing. You can then restrict a bucket so that it accepts only requests that arrive through your endpoint, which is the AWS counterpart of the virtual network rule.

### Choosing between service endpoints and private endpoints

Use a service endpoint when the callers are all in your virtual networks, you do not need a private IP address for the service, and the service supports endpoints. It is free in Azure, quick to set up and a clear step up from IP allow lists. Use a private endpoint when you need to reach the service from on-premises, when policy requires the public endpoint to be off, or when you want access limited to one specific resource. For the shop, which has only web servers in `snet-app` calling storage, a service endpoint is a perfectly sound first step this week. When the accountants in the office need the same data, the design moves on to a private endpoint.

### In practice

Enable the service endpoint on the app subnet, allow that subnet on the storage account, and only then deny everything else:

```bash
az network vnet subnet update --resource-group rg-shop --vnet-name vnet-shop \
  --name snet-app --service-endpoints Microsoft.Storage

az storage account network-rule add --resource-group rg-shop \
  --account-name stshopdata --vnet-name vnet-shop --subnet snet-app
az storage account update --resource-group rg-shop --name stshopdata \
  --default-action Deny
```

The first command turns the endpoint on for the subnet. The second adds the virtual network rule on the storage account. The third flips the default action to deny. Check afterwards that the web application can still read an image, then try the same read from a laptop and confirm that it is refused.

The AWS gateway endpoint for S3 attaches to a route table:

```bash
aws ec2 create-vpc-endpoint --vpc-id vpc-0example \
  --service-name com.amazonaws.us-east-1.s3 \
  --vpc-endpoint-type Gateway --route-table-ids rtb-0example
```

The service name includes the region, so change `us-east-1` to the region your VPC is in.

### Common mistakes

- Setting the default action to deny before adding the subnet rule, which cuts the application off.
- Expecting a service endpoint to work from the office over a VPN.
- Enabling the endpoint on the subnet but forgetting to add the rule on the service, then wondering why nothing is restricted.
- Assuming the service has become private. It has the same public address as before.

### Key ideas

- A service endpoint sends a subnet's traffic to a service over the provider backbone and lets the service identify the subnet.
- Both halves are required: the endpoint on the subnet and a virtual network rule on the service. Add the rule before setting the default action to deny.
- The service keeps its public address and the endpoint does not reach on-premises users.
- It covers a service type in general, not one resource.
- AWS gateway endpoints do the same for S3 and DynamoDB through route tables, at no charge.

### Key terms

- **Service endpoint**: a subnet setting that routes traffic to a service over the provider backbone.
- **Virtual network rule**: a service firewall rule that allows a subnet.
- **Gateway endpoint**: the AWS route-table endpoint for S3 and DynamoDB.
- **Default action**: what the service firewall does with traffic that matches no rule.

## Lesson 3: Private endpoints and Private Link

Service endpoints improve the route but the service keeps its public face. A **private endpoint** goes further: it puts the service inside your network, at least as far as addressing goes. For Contoso Shop's SQL server, `sql-shop`, the result is a private address such as `10.20.3.5` in the data subnet, and the web servers connect to that address the way they would connect to any server on the network.

### What a private endpoint is

A private endpoint is a **network interface**, the virtual equivalent of a network card, that Azure creates in a subnet you choose. It takes a private IP address from that subnet's range, exactly as a VM's network card would. The difference is what is on the other side. A VM's network card connects to a VM. A private endpoint's network card is connected to one specific managed resource, over the provider's **Private Link** technology. When something sends a packet to `10.20.3.5` on port 1433, Private Link carries it to the `sql-shop` server and nowhere else.

Because the endpoint has an ordinary private address, everything you already know about private networks applies. A VM in the same virtual network can reach it. A VM in a peered network (module 32) can reach it. An office computer can reach it over a VPN or private circuit (module 36), as long as routing and DNS are set up. That last point is the decisive improvement over service endpoints.

### Tied to one resource

The endpoint is connected to one resource, not to a service in general. The endpoint for `sql-shop` reaches `sql-shop` and nothing else. If an attacker took over a server in the shop's network and tried to copy data to their own SQL server using the endpoint, it would not work, because the endpoint cannot be redirected to another server. For this reason private endpoints are the standard answer to data theft concerns: you can allow a subnet to talk to exactly the databases and storage accounts it needs and no others.

Many services have more than one kind of access, so you also choose a **sub-resource**, also called the **group ID**. For a storage account the choices include `blob`, `file`, `queue`, `table`, `dfs` and `web`, which are separate services with separate addresses. A private endpoint with group ID `blob` reaches blob storage only. If the shop uses blobs for images and file shares for reports, it needs two endpoints for the one account. For Azure SQL there is one group ID, `sqlServer`, and for Key Vault it is `vault`. If you choose wrongly, the endpoint exists and shows as connected, but the application's requests still go elsewhere, because they are for a different sub-resource.

### Connection approval

An endpoint is a request to connect to a resource, and the resource has an owner. If you create an endpoint for a resource in your own subscription and you have the permissions, Azure approves it automatically. If the resource belongs to another subscription or organisation, the owner has to approve the connection, and until then it shows as **Pending**. A rejected connection stays rejected. This is how a company can publish a service to its customers privately: it creates a Private Link service, and each customer creates an endpoint to it, which the company approves.

### The AWS interface endpoint

AWS does the same with an **interface endpoint**, built on **AWS PrivateLink**. It creates an endpoint network interface in each subnet you pick, and each gets a private IP from that subnet. Instead of Azure's network policies, you protect it with a **security group** that allows the ports your callers need. Many AWS services support interface endpoints, for example Secrets Manager and the Systems Manager services, and you can publish your own service behind a Network Load Balancer so that other VPCs reach it privately. S3 supports both gateway and interface endpoints.

### Costs and traffic rules

Private endpoints are not free. Azure charges per hour for each endpoint and per gigabyte of data it processes, and AWS interface endpoints are charged in the same two ways, hourly per endpoint per zone and per gigabyte. Check the current pricing pages before planning dozens of endpoints. The cost is usually small next to the risk it removes, but a design with an endpoint for every sub-resource of every storage account adds up, so plan them.

Traffic rules are another point to know. By default, the network security group rules from module 31 and user-defined routes (module 32) are not applied to private endpoint traffic. You switch that on with the subnet's **private endpoint network policies** setting, which is disabled by default and can enable network security group support, route table support or both. If a rule seems to be ignored, this setting is the first thing to check, and the Azure documentation lists the options.

### Putting it together for the shop

The plan for `sql-shop` is as follows. Create the endpoint in the data subnet, `snet-data`, with group ID `sqlServer`. Azure assigns an address, say `10.20.3.5`. Create the matching private DNS record, covered in the next lesson, so that the server's name leads to that address. Test from the web subnet. Only then think about turning the public endpoint off. The order matters, and the whole module is built around it. Notice that nothing in this plan touches the application's code or connection string, which is one of the strengths of the approach: the name stays the same and only the answer DNS gives for it changes.

### In practice

Create a private endpoint for the shop's SQL server in the data subnet. The first line looks up the server's resource ID, which the endpoint needs:

```bash
SQL_ID=$(az sql server show --resource-group rg-shop --name sql-shop --query id -o tsv)
az network private-endpoint create --resource-group rg-shop --name pe-sql-shop \
  --vnet-name vnet-shop --subnet snet-data \
  --private-connection-resource-id "$SQL_ID" \
  --group-id sqlServer --connection-name pec-sql-shop
```

Read the private IP it received. The answer lists the name and addresses the endpoint was given:

```bash
az network private-endpoint show --resource-group rg-shop --name pe-sql-shop \
  --query "customDnsConfigs"
```

The AWS interface endpoint for a service in a VPC looks like this:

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

### Key ideas

- A private endpoint is a network interface in your subnet with a private IP, connected to one specific managed resource.
- Because it has an ordinary private address, it works from peered networks and from on-premises over VPN or private circuits.
- You choose a sub-resource, so a storage account needs one endpoint per service you use.
- Connections to resources owned by someone else need the owner's approval.
- AWS interface endpoints work the same way and are protected by a security group.
- Endpoints cost an hourly and per-gigabyte charge, and network security groups apply to them only when the subnet's network policies setting allows it.

### Key terms

- **Private endpoint**: a private-IP network interface connected to one managed resource.
- **Sub-resource / group ID**: the part of a service the endpoint reaches, such as `blob`.
- **Interface endpoint**: the AWS PrivateLink endpoint, with a security group.
- **Approval**: the owner of a resource accepting a connection from another account.

## Lesson 4: Private DNS for private endpoints

The shop's team creates the private endpoint, and it shows as connected, with the address `10.20.3.5`. They test the application and it still connects to the database over the public address. Nothing is broken in the endpoint. The problem is that applications do not connect to addresses. They connect to names, and the name still points to the old place. A private endpoint is only useful if the service's name resolves to the private address.

{{visual:private-dns-privatelink}}

### Why the name still points to the public address

The application's connection string says `sql-shop.database.windows.net`. When the application starts, it asks DNS, the system you studied in module 33, for that name. Until you change something, DNS answers with the service's public IP, because that is what the public DNS record says. The application connects to the public endpoint, and the private endpoint sits unused.

You could put `10.20.3.5` in the connection string, but that fails for a good reason. Services present certificates for their names, so a connection to a bare address fails the check. Servers may also be moved, or the address may change when the endpoint is recreated. The right solution is to keep the name and change what it resolves to, but only for machines on your network.

### How the privatelink name works

Azure uses a naming trick. Each service has a special zone name that begins with `privatelink`, for example `privatelink.database.windows.net` for SQL and `privatelink.blob.core.windows.net` for blob storage. When you create a private endpoint, the public DNS name of the resource becomes an alias, a **CNAME** record, that points to a name in this special zone: `sql-shop.database.windows.net` is an alias for `sql-shop.privatelink.database.windows.net`. Azure's public DNS maintains that alias for you.

The public `privatelink` zone has no useful answers, so on its own an outside resolver would still reach the public IP. The second half is up to you. You create a **private DNS zone** with the same name, `privatelink.database.windows.net`, and add a record in it: `sql-shop` leads to `10.20.3.5`. A machine that uses your private zone follows the chain. It asks for `sql-shop.database.windows.net`, receives the alias `sql-shop.privatelink.database.windows.net`, and the private zone answers that with `10.20.3.5`. A machine that does not use your zone follows the same alias but ends at the public address. The same name therefore gives different answers depending on where you ask from, which is how it is meant to work. Follow this chain in the diagram, from the application's question to the private address.

### Linking the zone to the network

A private DNS zone has no effect until it is **linked to a virtual network**. The link tells Azure that machines in `vnet-shop` should use that zone when they resolve names. The zone and the network can be in different resource groups, and one zone can be linked to many networks, which suits the hub-and-spoke designs you saw earlier, where one zone serves many spoke networks. A zone with no link is a very common cause of "the private endpoint does not work".

You also avoid hand-editing records. When you create a private endpoint you can attach a **DNS zone group**. It creates the record in the zone when the endpoint is created and updates or removes it when the endpoint changes. This is much safer than typing records, which are forgotten when an endpoint is replaced.

### One zone per name

Keep exactly one zone for each `privatelink` name per organisation, ideally in one central resource group, and link that zone to every virtual network that needs it. If a second team creates its own `privatelink.database.windows.net` zone in another resource group and links it to a different network, the records are split. Each network sees only its own zone's records, and a name that works from one place fails from another. Support staff then spend an afternoon comparing two networks that look identical. A central zone, owned by the network team and linked everywhere, avoids this entirely.

### Custom DNS servers

If the virtual network uses its own DNS servers, for example domain controllers that also run DNS, the machines in the network ask those servers, not Azure. Those servers must forward queries for the service's name to Azure's resolver at `168.63.129.16`, a special address available only to resources inside Azure, which is the resolver that sees your linked private zones. Without that forwarder, the domain controller sends the question to the internet and the public address comes back. Symptoms of this mistake look odd: machines that use Azure's default DNS get the private address while machines that use the domain controllers get the public one, in the same subnet. Check which DNS server a machine uses before you suspect the endpoint.

### The AWS version

AWS does much of this for you. When you create an interface endpoint with **private DNS enabled**, AWS creates a private hosted zone for the service's normal name, for example `secretsmanager.us-east-1.amazonaws.com`, in your VPC. Inside the VPC, the normal name then resolves to the endpoint's private IPs, and applications and the AWS CLI work unchanged. The VPC needs DNS support and DNS hostnames turned on for this to function. Private DNS applies only to the VPC the endpoint lives in, so a peered VPC or an office network does not benefit automatically. That is the same hybrid gap that lesson 6 closes in Azure, and AWS closes it with Route 53 Resolver endpoints.

### Testing, from the right place

The test is simple. Resolve the name from a machine inside the linked network. A private address, such as `10.20.3.5`, means it works. A public address means it does not. Where you test from matters: a laptop at home asks public DNS and correctly sees the public address, which proves nothing about the shop's network. Run the test from a VM in `snet-app`, since that is where the application runs. If the answer is wrong, look at the chain in order: is the zone linked to this network, does the zone hold a record for the server, and which DNS server does the machine actually use? A cached answer can also mislead, so clear the machine's DNS cache and repeat.

### In practice

Create the zone, link it to the network and attach it to the endpoint:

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

The first command makes the zone. The second links it to `vnet-shop`; `--registration-enabled false` says that VMs should not register their own names in it, which is right for a `privatelink` zone. The third attaches the zone to the endpoint so the record is created for you.

Test from a VM in the network:

```powershell
Resolve-DnsName sql-shop.database.windows.net
```

The answer should show the `privatelink` alias and a private address.

### Common mistakes

- Creating the zone but not linking it to the virtual network.
- Creating a second zone with the same name in another resource group, so records are split.
- Testing from your own laptop outside the network, seeing the public address and concluding it is broken.
- Forgetting on-premises users, who keep resolving the public address (the next lessons cover them).

### Key ideas

- Applications use names, so a private endpoint needs DNS that resolves the service's name to the private IP.
- The public name becomes an alias to a `privatelink` name, and a private DNS zone with that name supplies the private address.
- The zone must be linked to each virtual network that needs it, and a DNS zone group maintains its records.
- Use one zone per `privatelink` name, and forward from custom DNS servers to `168.63.129.16`.
- AWS interface endpoints with private DNS enabled do this automatically inside the VPC.
- Always test from a machine inside the network.

### Key terms

- **Private DNS zone**: a DNS zone only visible inside linked virtual networks.
- **`privatelink` name**: the special DNS name the public name points to.
- **Virtual network link**: the connection between a zone and a network.
- **DNS zone group**: the setting on a private endpoint that creates and updates its DNS record.
- **Conditional forwarder**: a DNS rule that sends queries for one domain to a chosen server.

## Lesson 5: Disabling public access

The private path works. The application resolves `sql-shop.database.windows.net` to `10.20.3.5` and connects through the endpoint. But the public endpoint is still there, so nothing has been gained against an attacker who comes from the internet. The last step is to turn the public door off, and to prove, with evidence, both that the application still works and that the outside world is locked out.

### The order of steps

The order is the most important thing to learn in this lesson. First create the private endpoint. Second link private DNS and confirm the name resolves to the private address. Third test the real application from the subnet it runs in. Only then, fourth, disable public access. If you switch it off first and the private path turns out not to work, the shop is down, and under pressure people tend to reopen the public door in a hurry and forget to close it again.

Plan the way back as well. Write down the exact setting you are about to change, so that the rollback is one command and not a debate during an outage.

### How to turn it off in Azure

For an Azure SQL server, the setting is **public network access**. When it is disabled, the public address stops accepting connections altogether, and the only way in is a private endpoint. For a storage account the same-named setting does the equivalent. There is a second, separate storage setting, **allow blob anonymous access**, which controls whether containers can be made readable by anyone without credentials. Unless the shop really publishes files to the world, turn it off. It is a good habit to treat the two settings as a pair: one closes the network door, the other closes the "no password needed" door.

Other managed services have similar switches. Key Vault, container registries, Azure Service Bus and Cosmos DB all have a public network access setting or a firewall mode. Go through everything in the resource group. A common failure is a perfectly closed database next to a storage account that holds its backups and is still open to the world.

When a storage account's firewall is on, some Azure services can still be allowed through an exception for **trusted Microsoft services**, which is a separate option that you should review rather than accept blindly. Azure SQL's firewall also has an item called "allow Azure services and resources to access this server", which in effect opens the server to every Azure customer's resources. If it is on, a private endpoint design is not finished, so check it and remove it.

### How to do it in AWS

In AWS the details differ. An RDS database does not use an interface endpoint, because it already lives in your VPC. Your job is to make sure it is not **publicly accessible**, and that its security group allows only the application's security group on the database port. For S3, turn on **Block Public Access** for the account and the bucket, and add a bucket policy with a condition on the VPC endpoint, using the `aws:SourceVpce` condition key, so that the bucket only answers requests that arrive through your endpoint. Be careful with that policy: a deny statement with the wrong condition can lock out administrators and, in the worst case, even the bucket's owner from changing the policy.

### How administrators will get in

Once public access is off, you cannot manage the database from your desk over the internet any more. The people who maintain the shop need a planned way in from inside the network: a **jump host** (a hardened VM that administrators sign in to first), Azure Bastion, the VPN from module 36, or an office network connected through private circuits. Decide this before you switch public access off, and test it. That plan is often called **break-glass** access: a documented, controlled emergency way in for when normal access is blocked. Make sure more than one person knows it works.

### Making it stick with policy

A one-time fix is fragile, because the next engineer who creates a storage account gets the defaults again. **Azure Policy** can deny the creation of resources that have public network access enabled, or report existing ones that do. In AWS, Config rules such as the managed rule that checks for publicly accessible RDS instances do the same. Use the policy in audit mode at first to see how many resources it flags, and move to deny once the existing ones are fixed. This turns your one-off change into a standard for the whole subscription, an idea you will meet again in the governance module.

### Proving it worked

Declaring success because the portal now shows "Disabled" is not enough. The evidence you need has four parts: the application connects, an outside connection is refused, DNS answers with the private address, and the change is written in the ticket. A test from outside should fail with a timeout or an error that the request was blocked. A test from inside should succeed. Keep the output. Also test the application itself, not just the port: run a real query and load a real image, because a port can answer while a certificate, login or name problem still breaks the application. Paste the results into the ticket, so a reviewer a month later can see what was proved without repeating it.

### In practice

Turn off public access on the SQL server and on the storage account:

```bash
az sql server update --resource-group rg-shop --name sql-shop \
  --enable-public-network false
az storage account update --resource-group rg-shop --name stshopdata \
  --public-network-access Disabled --allow-blob-public-access false
```

Prove it from both sides with the same command:

```powershell
# From the app VM: should succeed
Test-NetConnection sql-shop.database.windows.net -Port 1433
# From a laptop outside the network: should fail or time out
Test-NetConnection sql-shop.database.windows.net -Port 1433
```

`Test-NetConnection` tries to open a TCP connection to the port and reports `TcpTestSucceeded` as True or False. Port 1433 is the standard SQL Server port. From the app VM the name resolves to the private address and the test succeeds; from the laptop the public endpoint no longer answers, so it fails.

Note it in the ticket: what changed, the time, how it was tested and how to roll it back.

### Common mistakes

- Disabling public access first and discovering that the private path was never working.
- Locking out the administrators who manage the service.
- Disabling public access on the database but leaving the storage account that holds its backups open.
- Declaring success from the portal setting without testing a real connection.

### Key ideas

- Disable public access only after the private endpoint and its DNS work, and the application has been tested from its own subnet.
- Azure SQL and storage accounts have a public network access setting, and storage also needs anonymous blob access turned off.
- Check every managed service in the environment, and the "allow Azure services" exception on SQL.
- In AWS, keep RDS not publicly accessible, restrict by security group, and use S3 Block Public Access with a bucket policy tied to your VPC endpoint.
- Plan break-glass access for administrators before switching the public door off.
- Use Azure Policy or Config rules so the setting becomes a standard, and prove the result with tests from inside and outside.

### Key terms

- **Public network access**: the on/off setting for a service's public endpoint.
- **Break-glass access**: a planned emergency way in when normal access is blocked.
- **Block Public Access**: the AWS S3 setting that prevents public buckets and objects.
- **Policy as guardrail**: a rule that stops or flags risky settings across a whole subscription.

## Lesson 6: Private endpoint DNS in hybrid networks

Everything so far worked for machines inside Azure. Now the shop's accountants, in the Contoso office, open a reporting tool on their own computers that connects to `sql-shop.database.windows.net`. The office is linked to Azure by a VPN, and the route to `10.20.3.5` works. Yet the tool times out. The reason is that the office's computers use the office's DNS servers, and those servers know nothing about the private DNS zone you linked to `vnet-shop`. They resolve the name the old way, get the public address, and the public door is now closed.

### Why the office cannot see the private zone

A private DNS zone answers only to the virtual networks it is linked to. A query that starts in the office goes to the office DNS server, which asks the internet's DNS, and reaches the public record. The VPN carries packets between the networks but does nothing for name resolution, because DNS is a separate service that has to be told where to ask.

The fix is to make the office's DNS server pass queries for the service names to a resolver that lives in Azure and can see the zone. You might hope to forward straight to Azure's own resolver address, `168.63.129.16`, but that address is reachable only from inside Azure, so a server in the office cannot send to it.

### Azure DNS Private Resolver

Azure provides a managed service for this gap, **Azure DNS Private Resolver**. It has two parts, and it helps to think of them as two directions.

The **inbound endpoint** gives the resolver a private IP address in a dedicated subnet of a virtual network. The subnet is reserved for the resolver and is delegated to it. The address, for example `10.20.4.4`, is reachable over the VPN. The office DNS server forwards queries to that address, and the resolver, which runs inside Azure, can see the private zone and answers with the private IP. The **outbound endpoint** and its **forwarding rules** work the other way round. They let machines in Azure resolve names that exist only in the office, such as `corp.example.com`, by sending those queries on to the office's DNS servers. The shop needs the inbound half for this problem, and often the outbound half too.

For the resolver to answer correctly, the private DNS zone, for example `privatelink.database.windows.net`, must be linked to the virtual network that holds the resolver. In a hub-and-spoke design, that is usually the hub, where the VPN connection also ends.

### What to forward, and why

On the office DNS server, you create a **conditional forwarder**, a rule that says "for names in this domain, ask this server instead of the usual path". The question is which domain. Microsoft's guidance is to forward the public zone name, for example `database.windows.net` for SQL and `blob.core.windows.net` for storage, and not the `privatelink` name. The reason is that applications ask for the public name. The office server sends that question to the resolver, which follows the `privatelink` alias and answers with the private address, as in lesson 4.

This has a side effect worth understanding. All queries for the forwarded domain now go to Azure, including those for storage accounts that have no private endpoint. These still come back with public addresses, so they keep working, but the office now depends on the forwarder path and the VPN being up for those names too. If the link fails, name resolution for those services fails with it, so treat the resolver and the VPN as production infrastructure and monitor them.

### Routes and firewalls on both sides

DNS uses UDP and TCP port 53. For the forwarder to work, the network path between the office DNS server and the inbound endpoint has to carry that traffic. The VPN or ExpressRoute link must have a route to the resolver's subnet, and any network security group or firewall on the way must allow port 53. A very common time-waster is to test from the office before the route exists and conclude that the configuration is wrong. Before blaming DNS, confirm the basics with a ping or a port test to the inbound endpoint's address, which tells you whether the network path exists at all.

### The AWS version

AWS uses **Route 53 Resolver** for the same pattern. An **inbound endpoint** has IP addresses in your VPC that the office's DNS servers forward to. An **outbound endpoint**, with **rules** for chosen domains, forwards queries from the VPC to the office's DNS servers. Interface endpoints with private DNS enabled supply the private answers inside the VPC, as in lesson 4. The two clouds differ in detail, but the idea is the same: a resolver that can see the private records, reachable from the other network, and a forwarding rule on the DNS server that sends it the right questions.

### Diagnosing a failure

When the office still gets the public address, work from the machine outward in a fixed order. First, check that the office computer actually uses the office DNS server. Second, check that the forwarder exists for the public zone name and points to the inbound endpoint's IP. Third, check that the route and firewalls allow DNS to the resolver. Fourth, check that the private zone is linked to the network that holds the resolver, and that the record exists in the zone. Each step rules out one layer, so you always know what is left.

### In practice

Add the conditional forwarder on a Windows Server DNS server in the office. The address is the inbound endpoint's private IP:

```powershell
Add-DnsServerConditionalForwarderZone -Name "database.windows.net" `
  -MasterServers 10.20.4.4
```

The cmdlet creates a conditional forwarder zone for the domain and lists the server or servers that should answer. The backtick at the end of the first line only continues the command on the next line.

Test from an office computer, and from a machine in Azure to compare:

```powershell
Resolve-DnsName sql-shop.database.windows.net
```

An office answer with a `privatelink` alias and a `10.x` address means the hybrid path works. If it still shows a public address, check the forwarder, then the zone's virtual network link, then the route to the inbound endpoint. If the office computer has cached the old answer, clear it first with `Clear-DnsClientCache`.

Record the resolver's IP address, the forwarders and which team owns the office DNS server in the ticket, so the next change is not a surprise.

### Common mistakes

- Pointing the office forwarder at `168.63.129.16`, which the office cannot reach.
- Forgetting to link the private DNS zone to the network that holds the resolver, so the resolver answers with the public address.
- Forwarding only the `privatelink` name, which office applications never ask for.
- Testing from the office before the VPN or ExpressRoute route to the resolver exists.
- Changing the office DNS server without telling the team that owns it.

### Key ideas

- Private DNS zones answer only to linked virtual networks, so office and on-premises machines keep getting the public address.
- Azure DNS Private Resolver's inbound endpoint gives on-premises DNS servers a private address to forward to; its outbound endpoint and rules let Azure resolve office names.
- Link the private zone to the network that holds the resolver, usually the hub.
- Forward the public zone name from the office, not the `privatelink` name, and carry port 53 over the VPN.
- AWS uses Route 53 Resolver inbound and outbound endpoints for the same job.
- Diagnose in order: client, forwarder, route and firewall, zone link and record.

### Key terms

- **Azure DNS Private Resolver**: a managed Azure service that forwards DNS queries between Azure and other networks.
- **Inbound endpoint**: the private IP address that on-premises DNS servers forward queries to.
- **Outbound endpoint and forwarding rules**: the part that sends Azure queries for chosen domains to other DNS servers.
- **Route 53 Resolver endpoints**: the AWS equivalent, with inbound and outbound endpoints.
