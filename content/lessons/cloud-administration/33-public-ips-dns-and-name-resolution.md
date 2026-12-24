# Module 33: Public IPs, DNS and Name Resolution

People type names, but networks move packets to addresses. This module covers the addresses that make a cloud resource reachable from the internet, the DNS service that turns a name into one of those addresses, the private DNS that does the same job inside your virtual networks, and the method for finding out why a name does not resolve. DNS is behind a surprising share of "the site is down" tickets, so this is a skill you will use constantly.

## Lesson 1: Public and private IP addresses

Suppose a small company called Contoso Shop moves its web shop into Azure. A customer in another country types a name into a browser and expects the shop to appear. For that to work, something on the internet must be reachable, and that something needs an address the whole internet can route to. At the same time, the shop's database must never be reachable from the internet at all. Cloud networking solves both needs with two kinds of IP address, and choosing which resource gets which kind is one of the most important security decisions in a cloud design. By the end of this lesson you should be able to explain the difference, create a public address, and decide where one belongs.

### Private addresses: the default

Every network interface in a virtual network receives a **private IP address** from its subnet's range. Module 30 introduced the private ranges, such as `10.0.0.0/8`. These addresses are reused by millions of networks and are not routed on the public internet. A private address therefore works only inside the virtual network and the networks connected to it by peering or a VPN. When the Contoso Shop web server has the private address `10.20.1.4`, nobody outside can send a packet to it directly, however much they would like to.

The operating system inside a virtual machine only ever sees this private address. If you run `ipconfig` on a Windows VM or `ip addr` on a Linux VM, you see `10.20.1.4`, not whatever public address the cloud has attached. The translation between the two happens in the cloud network, outside the guest, which surprises people the first time they look.

### Public addresses: a separate resource

A **public IP address** is routable on the internet. In Azure it is a resource of its own with its own name, SKU and settings, and you associate it with something that needs to be reached: a virtual machine's network interface, a public load balancer, an Azure Firewall, a VPN gateway or a Bastion host. In AWS you either let an address be assigned automatically when an instance launches, or you allocate an **Elastic IP address** that belongs to your account until you release it.

Azure's current type is the **Standard** SKU. A Standard public IPv4 address is static, meaning it does not change for as long as the resource exists, and it is secure by default: it accepts no inbound traffic until a network security group explicitly allows it (module 31). Microsoft retired the older Basic SKU on 30 September 2025, so new designs use Standard. If you meet an old estate that still has Basic addresses, treat upgrading them as a task.

One more behaviour deserves mention. A VM with no public address can still reach the internet outbound, because Azure assigns it a shared address for outgoing connections. That address is not yours, is not dedicated to the VM and can change over time. It is never the right thing to put in a DNS record or in a partner's allow-list. Azure is also phasing this behaviour out: for the API version released after 31 March 2026, subnets in new virtual networks are private by default, so VMs there need an explicit outbound method (a NAT gateway, a public IP on the NIC, or a load balancer with outbound rules) before they can reach the internet. Existing networks are not changed.

### Static or dynamic, and why DNS cares

An allocation method describes whether an address stays fixed. A **static** address stays the same until you release it. A **dynamic** address, where it is still offered, can change, for example when a machine is stopped and started. The consequence for DNS is direct. A DNS record is a promise that a name leads to an address. If you point the record at an address that can change, the first time it changes the name leads nowhere or, worse, to somebody else's server. Always use a static address for anything that a name points to, or point the name at a resource that follows the address, as lesson 3 shows.

### Where public addresses belong

The safest design puts as few public addresses as possible in the network. Each one is a target that the internet's scanners will find within minutes. Instead of giving every VM a public address, put one on a load balancer, an application gateway, a firewall or a Bastion host in front, and keep the VMs on private addresses only. Customers reach the load balancer; the load balancer reaches the VMs privately. Public addresses also cost money in both clouds, whether or not anything is attached, so an unattached address is waste. The listing command in the next section finds them.

### In practice

Create a static Standard public IP in Azure for the shop's front end, then read the address that was assigned:

```bash
az network public-ip create --resource-group rg-shop --name pip-shop \
  --sku Standard --allocation-method Static
az network public-ip show --resource-group rg-shop --name pip-shop --query ipAddress --output tsv
```

The first command creates the resource; the second prints only the address, which is what you would put in a record. The same in PowerShell:

```powershell
New-AzPublicIpAddress -ResourceGroupName rg-shop -Name pip-shop -Location eastus `
  -Sku Standard -AllocationMethod Static
(Get-AzPublicIpAddress -ResourceGroupName rg-shop -Name pip-shop).IpAddress
```

In AWS, allocate an Elastic IP, which you then associate with an instance or a network interface:

```bash
aws ec2 allocate-address --domain vpc
```

Find public addresses that are not attached to anything, a common source of wasted cost:

```bash
az network public-ip list --query "[?ipConfiguration==null].{name:name, ip:ipAddress}" --output table
```

### Common mistakes

- Putting a public IP on every VM "to make it easy". Each one is a target on the internet.
- Pointing a DNS record at an address that can change.
- Leaving unattached public addresses running after a project ends.
- Mixing up the VM's private address (seen inside the VM with `ipconfig`) with its public address, which the guest operating system never sees.

### Key ideas

- A private address comes from the subnet and works only inside connected networks; the guest operating system sees only this one.
- A public address is a separate resource in Azure, and an Elastic IP or automatic address in AWS.
- Standard public IPs in Azure are static and closed to inbound traffic until a security rule allows it; Basic was retired in September 2025.
- A DNS record must never point at an address that can change.
- Put public addresses on front-end services such as load balancers and keep VMs private.

### Key terms

- **Private IP address**: an address from a private range, reachable only inside connected networks.
- **Public IP address**: an internet-routable address, a separate resource in Azure.
- **Elastic IP**: AWS's static public IPv4 address that you own until you release it.
- **Static and dynamic allocation**: whether an address stays fixed or may change.

## Lesson 2: Hosting a DNS zone

A public IP address gets Contoso Shop onto the internet, but customers will not type `203.0.113.10`. They will type `shop.example.com`. The system that turns names into addresses is the **Domain Name System (DNS)**, and you will manage part of it. This lesson explains who is responsible for what in DNS, how a cloud DNS service holds your records, and the one step that people forget and that makes a new zone useless.

### How DNS answers a question

When a browser needs the address for `shop.example.com`, it asks a **resolver**, a server run by the user's internet provider or company that finds answers on behalf of clients. The resolver does not know the answer, so it works down from the top. It asks a root server which servers handle `.com`, asks those which servers handle `example.com`, and finally asks one of those the actual question. The last servers, the ones that hold the real records for the domain, are called **authoritative name servers**. The resolver then returns the address to the browser and keeps a copy for a while, which is called caching.

Your job as a cloud administrator is to operate the authoritative part: to hold the records for your domain on name servers that answer correctly and reliably.

### Domain, registrar and zone

Three separate things get mixed up here. A **domain** such as `example.com` is a name you register for a period of time through a **registrar**, a company accredited to sell domain names. A **DNS zone** is the set of records for that domain, the actual list of "this name goes to that address". The zone is hosted on **name servers** that answer queries about it.

Registering a domain and hosting its zone are different jobs, and they can be done by different companies. Contoso Shop can buy `example.com` from a registrar and host the zone in Azure DNS. **Azure DNS** and **Amazon Route 53** both host public zones; Route 53 is also a registrar.

### Delegation: the step people forget

When you create a zone in Azure DNS or Route 53, the service gives you a set of four name servers. Azure's look like `ns1-37.azure-dns.com`, `ns2-37.azure-dns.net`, `ns3-37.azure-dns.org` and `ns4-37.azure-dns.info`, so they end in four different top-level domains. At that moment the zone exists, but the internet does not know it. The `.com` servers still say that the registrar's name servers handle `example.com`, and those know nothing about your new records.

You fix this with **delegation**. At the registrar you replace the domain's **NS records** (name server records) with the four name servers your cloud service gave you. Use all four, exactly as given. From then on the chain of questions described above ends at your zone. The cloud console cannot do this for you when the domain is registered elsewhere, because the registrar is the only place that can change what `.com` says about your domain. A new zone with correct records that "does not work" is almost always a zone that was never delegated, or that was delegated to the servers of a different copy of the same zone.

### What a zone contains from the start

Every zone is created with two kinds of record that you did not write. The **SOA** (start of authority) record holds administrative data about the zone, and the **NS** records list its name servers. Leave both alone: you cannot delete the SOA record or the NS records at the apex, and you cannot remove or change the name servers Azure put there.

Every record also has a **TTL**, or time to live, a number of seconds. It tells resolvers how long they may keep the answer before asking again. Many records default to 3600 seconds, one hour. A long TTL reduces load and speeds up lookups; a short TTL makes changes take effect sooner. Lesson 3 uses this to plan a safe change.

### Protect the zone

A mistake in a DNS zone can take down every service on the domain at once: web, mail and sign-in. Treat zone changes as sensitive. Limit who can edit them with role-based access control, give most people read-only access, and record the old values before changing anything so you can undo a bad edit. In Azure you can also put a `CanNotDelete` resource lock on the zone, which stops anyone deleting it by accident, even someone who is otherwise allowed to edit it.

### Subdomains and child zones

A zone does not have to hold everything below its domain. Contoso Shop can keep `shop.example.com` as an ordinary record in the `example.com` zone. If a separate team later needs to run `apps.example.com` on its own, you can create a second zone for it and add NS records for `apps` in the parent zone that point at the new zone's name servers. This is the same delegation as in the registrar step, one level down, and it lets that team change its records without touching the parent zone.

### In practice

Create a public zone in Azure DNS and list the name servers to give the registrar:

```bash
az network dns zone create --resource-group rg-dns --name example.com
az network dns zone show --resource-group rg-dns --name example.com --query nameServers
```

The output is four names. Enter exactly those at the registrar as the domain's name servers. In PowerShell:

```powershell
New-AzDnsZone -ResourceGroupName rg-dns -Name example.com
(Get-AzDnsZone -ResourceGroupName rg-dns -Name example.com).NameServers
```

In AWS, create a public hosted zone. The caller reference is any unique string that prevents the request being run twice by accident:

```bash
aws route53 create-hosted-zone --name example.com --caller-reference "example-com-001"
```

Check that delegation is in place by asking the internet which name servers answer for the domain. The result should be the four servers your cloud service gave you:

```bash
dig NS example.com +short
```

### Common mistakes

- Creating the zone and forgetting to update the name servers at the registrar, so the new records are never used.
- Creating the same zone twice and entering the name servers of the wrong one.
- Deleting the zone to "start over" without checking what else depends on it.
- Changing records on a production zone without noting the old values first.

### Key ideas

- A resolver finds answers by working down from the root until it reaches the domain's authoritative name servers.
- A domain is registered at a registrar; its zone of records is hosted on name servers, possibly elsewhere.
- Delegation means putting the cloud service's name servers into the domain's NS records at the registrar; without it the zone is never used.
- SOA and NS records come with a zone and must stay.
- TTL controls how long answers are cached, and zone access should be tightly controlled.

### Key terms

- **Zone**: the set of DNS records for a domain, hosted on name servers.
- **Registrar**: the company where a domain name is registered.
- **Delegation**: pointing the domain's NS records at the zone's name servers.
- **TTL**: how long, in seconds, a DNS answer may be cached.
- **Authoritative name server**: a server that holds a zone and gives its definitive answers.

## Lesson 3: Records for a web app

The zone for `example.com` is live and delegated, and now Contoso Shop must publish the records that make the web shop reachable at `shop.example.com`, the plain `example.com` and `www.example.com`. A small number of record types do almost all of this work. This lesson explains what each does, the rule about CNAMEs that traps everyone once, how cloud alias records solve it, and how to change a record without surprising users.

### The records you will use most

An **A record** maps a name to an IPv4 address: `shop.example.com` to `203.0.113.10`. An **AAAA record** does the same for an IPv6 address. These are the final answers a browser needs.

A **CNAME record** (canonical name) maps one name to another name instead of an address. `www.example.com` can be a CNAME for `shop-app.azurewebsites.net`. The resolver then looks up the second name in turn. CNAMEs are valuable when the target belongs to a cloud service that may change its address: you point at the service's name and let the provider keep the address current.

Three more records come up constantly. An **MX record** says which servers receive mail for the domain. A **TXT record** holds free text, and is used to prove that you own a domain to a cloud service and to publish email policy. The **NS records** you met in lesson 2 delegate a name to name servers.

### The CNAME rules

A CNAME says "this name is an alias for that one", so it cannot coexist with any other record at the same name. If `shop.example.com` is a CNAME, it cannot also have an MX or TXT record. This causes trouble at the **zone apex**, the bare domain `example.com`. The apex must hold the SOA and NS records, so a CNAME cannot be placed there. A shop that wants customers to type just `example.com` therefore cannot simply point the apex at a cloud service's name. A plain A record works, but it pins an address that can change.

### Alias records

Both Azure DNS and Route 53 offer an **alias record** to solve this. An alias record looks like an A or AAAA record to the outside, so it can sit at the apex, but instead of a fixed address it points at a cloud resource: an Azure Standard public IP, a Traffic Manager profile, a CDN endpoint, an Azure Front Door endpoint, or in Route 53 a load balancer, a CloudFront distribution or an S3 website. When the resource's address changes, the alias follows it automatically, and if an Azure resource is deleted the alias record set becomes empty instead of pointing at an old address. Route 53 does not let you set a TTL on an alias that points at an AWS resource; it uses the resource's own. Use an alias record for apex names that point to cloud resources.

### Changing a record safely

A record change does not reach everyone at once, because resolvers hold the old answer until its TTL runs out. If the TTL is one hour, some users keep reaching the old server for up to an hour after you change the record. For a planned move, lower the TTL to 300 seconds at least one old-TTL period before the change. Then change the record, check it, and raise the TTL again later. Keep the old server running until you are sure traffic has moved, so you can switch back if the new one has a problem.

### A worked example

Put the records together for Contoso Shop. The apex `example.com` gets an alias A record that points at the Standard public IP in front of the shop, so customers who type the bare domain reach it, even if the address is replaced later. The name `www` gets a CNAME to the apex, so both spellings end at the same place. A TXT record at the apex holds the verification string that a cloud service asked for, proving that Contoso controls the domain; the service checks for the string and then trusts the domain's owner. Without such proof anyone could claim to own any name. An MX record lists the mail provider's servers, and nothing about the web setup touches it.

When a customer's browser asks for `www.example.com`, the resolver finds the CNAME and then has to ask a second question, for the apex, to get an address. That extra lookup is invisible to the user, but it is why each CNAME in a chain adds a little delay and why you should avoid long chains. Two CNAMEs in a row are legal but cost two extra lookups, and a typing mistake in any link breaks the whole chain.

### In practice

Add an A record for `shop` with a short TTL in Azure DNS. The address is from a range reserved for documentation:

```bash
az network dns record-set a create --resource-group rg-dns --zone-name example.com \
  --name shop --ttl 300
az network dns record-set a add-record --resource-group rg-dns --zone-name example.com \
  --record-set-name shop --ipv4-address 203.0.113.10
```

The first command creates an empty record set with a five-minute TTL; the second puts the address into it. Add a CNAME so `www` follows `shop`:

```bash
az network dns record-set cname set-record --resource-group rg-dns --zone-name example.com \
  --record-set-name www --cname shop.example.com
```

In Route 53, changes are submitted as a JSON change batch. `UPSERT` means create the record, or replace it if it exists. Save this as `change.json`:

```json
{
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "shop.example.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [{ "Value": "203.0.113.10" }]
      }
    }
  ]
}
```

```bash
aws route53 change-resource-record-sets --hosted-zone-id Z0123456789EXAMPLE \
  --change-batch file://change.json
```

Test the answer straight from one of the zone's own name servers, which ignores every cache between you and the zone. Use a name server from your own zone's list:

```bash
dig @ns1-37.azure-dns.com shop.example.com A +short
```

### Common mistakes

- Trying to create a CNAME at the apex or next to another record at the same name.
- Changing a record that has a one-hour TTL and expecting the whole internet to follow in seconds.
- Typing the target of a CNAME wrongly, so the name resolves to nothing.
- Deleting the old server the moment the record changes, with no way back.

### Key ideas

- A and AAAA records give addresses; a CNAME gives another name; MX, TXT and NS serve mail, proof and delegation.
- A CNAME cannot share a name with other records, so it cannot sit at the zone apex.
- Alias records work at the apex and follow a cloud resource when its address changes.
- Cached answers last for the old TTL, so lower the TTL before a planned change.
- Keep the old server until the change is verified.

### Key terms

- **A and AAAA record**: maps a name to an IPv4 or IPv6 address.
- **CNAME record**: maps a name to another name.
- **Zone apex**: the bare domain, such as `example.com`.
- **Alias record**: a cloud record type that points a name at a cloud resource and can be used at the apex.

## Lesson 4: Private DNS zones

Contoso Shop's web servers need to reach the database at `db01.corp.example.internal`. Typing `10.20.2.10` into every configuration file would work until the database moves. Putting the name in public DNS would work too, but then the whole internet could see the company's internal layout. What the team wants is names that exist only inside its own networks. That is what a private DNS zone provides, and it also underpins how private endpoints work (module 37).

### What a private zone is

A **private DNS zone** looks like a public zone, with the same record types, but it answers only for the virtual networks that are linked to it. From any other place, including the internet, the names simply do not exist. In Azure the zone is a Private DNS zone, and in AWS it is a **private hosted zone** in Route 53.

The zone name needs at least two labels, so `corp.example.internal` is fine but `internal` alone is not. A zone has no effect until it is connected. In Azure you add a **virtual network link** from the zone to each network that should use it. In AWS you associate the private hosted zone with each VPC. A VM in a network that has no link asks the cloud's resolver for `db01.corp.example.internal` and is told it does not exist.

### Who answers inside the network

Machines in a virtual network ask a resolver for names. By default that is the cloud's own: in Azure it is reached at the special address `168.63.129.16`, and in AWS at the VPC's base address plus two (for a VPC of `10.0.0.0/16` that is `10.0.0.2`). With default settings the Azure resolver checks the linked private zones first and then answers for public names. In AWS the VPC must have DNS support and DNS hostnames turned on for private hosted zones to work.

This changes if you set a **custom DNS server** on the network, perhaps a domain controller. Azure then no longer consults your linked private zones on its own: the custom setting overrides the usual order. The custom server has to forward cloud names to the cloud resolver, or you can use Azure DNS Private Resolver. Forgetting this is a classic reason that private names stop working after a hybrid project begins.

### Auto-registration

Typing a record for every VM is tedious. Azure offers **auto-registration** as an option on a virtual network link. When it is on, each VM in the network gets an A record in the zone when it is created, and the record disappears when the VM is deleted or stopped. It applies to VMs only, to the primary network interface only, and a virtual network can have just one link with auto-registration (though it can be linked to many zones without it). Other resources, such as an internal load balancer, need records you add by hand.

### Links and peering

Peering joins networks for routing, but it does not share DNS links. If `vnet-core` is linked to the zone and `vnet-apps` is peered with it, the VMs in `vnet-apps` still cannot resolve the zone's names until `vnet-apps` has a link of its own. A single zone can be linked to many networks, so the fix is to add the link, not to copy the zone. A private zone is a global Azure resource, so one zone can serve networks in several regions.

### Same name inside and out

Sometimes a company wants one name to mean different things depending on where you stand. `shop.example.com` should lead customers to the public front door but lead the company's own servers straight to the internal address. This pattern is called split-horizon DNS. You build it with a public zone for `example.com` and a private zone with the same name linked to the virtual networks. Inside those networks the private zone answers. In Route 53, a name missing from the private zone returns "does not exist" and is not retried against public DNS unless you turn on public DNS fallback for that zone, so by default you must copy every name the internal machines need into the private zone. Azure has a similar option, a resolution policy of `NxDomainRedirect` on the virtual network link, but Microsoft documents it only for links to privatelink zones, so for an ordinary private zone plan on copying the names. People who forget this find that a name that works from their laptop fails on the servers.

### Private endpoints

The same mechanism makes private endpoints usable. When you give a storage account a private address in your network, applications still ask for its normal name, such as `contosostore.blob.core.windows.net`. A private DNS zone linked to the network makes that name resolve to the private address instead of the public one. Without the zone and its link, the application quietly keeps using the public address, and the private endpoint sits unused. Always check what an application's name resolves to from inside the network before deciding that a private endpoint is working.

### In practice

Create a private zone in Azure and link it to a virtual network with auto-registration enabled:

```bash
az network private-dns zone create --resource-group rg-dns --name corp.example.internal
az network private-dns link vnet create --resource-group rg-dns \
  --zone-name corp.example.internal --name link-vnet-core \
  --virtual-network vnet-core --registration-enabled true
```

Add a record by hand for a resource that auto-registration does not cover, such as a database:

```bash
az network private-dns record-set a add-record --resource-group rg-dns \
  --zone-name corp.example.internal --record-set-name db01 --ipv4-address 10.20.2.10
```

In AWS, create a private hosted zone and associate it with a VPC at creation:

```bash
aws route53 create-hosted-zone --name corp.example.internal \
  --vpc VPCRegion=us-east-1,VPCId=vpc-0abc1234 --caller-reference "corp-internal-001"
```

From a VM inside the linked network, check that the name resolves to the private address:

```powershell
Resolve-DnsName db01.corp.example.internal
```

### Common mistakes

- Creating a private zone and forgetting to link it, so nothing resolves.
- Expecting a private zone to answer for networks that are only peered with a linked one. Peering does not share the link; each network needs its own.
- Using the same zone name publicly and privately without thinking about which one answers where.
- Setting a custom DNS server on a network and forgetting that it must forward cloud names to the cloud resolver.

### Key ideas

- A private zone answers only for linked networks, and its names do not exist elsewhere.
- Azure uses a virtual network link and AWS associates a private hosted zone with a VPC.
- The built-in resolver (`168.63.129.16` in Azure) answers for private zones; a custom DNS server must forward to it.
- Auto-registration creates and removes VM records, one auto-registration link per network.
- Peered networks need their own links.

### Key terms

- **Private DNS zone / private hosted zone**: a zone that answers only for linked networks.
- **Virtual network link**: connects a private zone to a virtual network.
- **Auto-registration**: VM records created and removed automatically.
- **Resolver**: the service a machine asks to look up names.

## Lesson 5: Troubleshooting name resolution

A ticket arrives: "The shop is down." The web servers are healthy and the load balancer reports no problems, yet customers see an error, and some of them see the old site. The skill here is to avoid guessing and instead ask questions in a fixed order, so that you look at the right layer. The most important split is between two problems that feel identical to a user: the name does not lead to the right address, or the address does not answer.

### Separate resolution from connection

Every failure to reach a service falls into one of two bins. In the first, the **name does not resolve**, or resolves to the wrong address. In the second, the name resolves correctly, but the address does not respond because of a firewall rule, a missing route or a stopped server. Different tools and different teams belong to each bin, so find out which one you have before you change anything.

The order of questions is: does the name resolve, to what, from where, and does that address then respond? A name that resolves to the old server looks exactly like an outage, but nothing is broken except an answer that is out of date.

### Test from where the user is

DNS answers depend on who asks. A name can resolve on the public internet and fail from inside the virtual network, because a private zone with the same name exists and is answering instead, or because a custom DNS server fails to forward. The opposite also happens. So always test from the place the user is, and from a second place for comparison. A remote worker on a home network and a server in the virtual network can give different answers for the same name, and each answer is correct for its own location, so the question "what does DNS say?" has no meaning until you say from where.

### Walking through the Contoso ticket

Take the opening ticket. A technician on the company network runs a lookup for `shop.example.com` and gets `198.51.100.20`, the address of the old server. Asking the authoritative name server directly returns `203.0.113.10`, the new application. The two answers differ, so the zone is right and something between holds an old answer. The record's TTL was one hour and the change was made forty minutes ago. The conclusion is that nothing is broken: the answer will correct itself in about twenty minutes, and the right action is to wait, or to flush the cache on the resolver you control, rather than to edit the record again.

### Compare the resolver with the authority

First ask the **machine's own resolver**, which is what the user's software uses. Then ask the **authoritative name server** directly, which gives the truth from the zone. You find its name with an NS lookup for the domain, and you ask it by naming it in the command, as the examples below do. This skips every cache on the way, so it separates "the zone is wrong" from "someone's cache is stale". If the two answers differ, something between them is holding an old answer or interfering. If both are wrong, the record itself is wrong, or the zone is not delegated, or a CNAME points at a name that does not exist.

### Causes, in rough order of how often they occur

The record is wrong or missing. Delegation was never updated at the registrar. A TTL means the old answer is still cached. A CNAME targets a name that has a typing mistake. A private zone is not linked to the network. A custom DNS server does not forward cloud names. A resolver also caches **negative answers**, the statement that a name does not exist, so a record created a minute ago can seem not to work until the cached failure expires. After a change, the browser and the operating system keep caches of their own too, so clear them before drawing conclusions.

### After the name resolves

Once the name returns the right address, DNS is cleared. If the connection still fails, switch to the checks from other modules: the security rules from module 31 and the routes from module 32. Do not keep editing DNS to cure a firewall problem. A useful check is to connect to the address directly, bypassing the name. If `https://203.0.113.10` fails in the same way, the name was never the problem. If it works while the name fails, you are back in DNS.

### Record the evidence

Write down what you saw: the name, the resolver you asked, its answer, the TTL and the time. This turns a vague ticket into a clear one, and lets the next person see the state before your changes. Keep the first answer you saw even if it later changes, because it shows what users experienced, and add the commands you ran so a colleague can repeat them. Avoid changing records repeatedly while waiting for a cache to expire; each change resets what you are trying to observe.

### In practice

On Windows, ask the machine's own resolver, then ask a specific public one for comparison. `-Server` sends the question to that resolver directly:

```powershell
Resolve-DnsName shop.example.com -Type A
Resolve-DnsName shop.example.com -Type A -Server 1.1.1.1
```

Clear the local cache after a change:

```powershell
ipconfig /flushdns
```

On Linux or macOS, `dig` shows the answer with its TTL, and `+trace` follows the chain from the root so you can see where delegation breaks:

```bash
dig shop.example.com A
dig shop.example.com A +trace
```

Check that the address then answers on the web port:

```powershell
Test-NetConnection shop.example.com -Port 443
```

A finding written for the ticket, using the values from this example:

```text
Name: shop.example.com
Local resolver: 198.51.100.20 (old server), TTL 1800 remaining
Authoritative answer: 203.0.113.10 (new app)
Conclusion: the change is correct; the old answer is cached and will expire within 30 minutes.
```

### Common mistakes

- Testing only from your own laptop, which has its own cache.
- Changing records repeatedly while waiting for a cached answer to expire, which makes the picture harder to read.
- Blaming the network when the name simply resolves to the old address.
- Forgetting that a browser and the operating system keep their own caches.

### Key ideas

- Decide first whether the problem is resolution or connection; they have different tools and owners.
- Test from where the user is, and compare the local resolver with the authoritative server.
- Common causes are wrong records, missing delegation, cached answers, bad CNAME targets, unlinked private zones and custom DNS that does not forward.
- Negative answers are cached too.
- Record the name, resolver, answer, TTL and time as evidence.

### Key terms

- **Authoritative server**: the name server that holds the zone and gives the definitive answer.
- **Cache**: a stored answer reused until its TTL runs out.
- **Negative caching**: remembering that a name does not exist.
- **Propagation**: the time it takes for cached old answers to expire after a change.
