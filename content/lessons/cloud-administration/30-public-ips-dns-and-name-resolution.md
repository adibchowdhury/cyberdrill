# Module 30: Public IPs, DNS and Name Resolution

People type names, but networks move packets to addresses. This module covers the addresses that make a cloud resource reachable from the internet, the DNS service that turns a name into one of those addresses, the private DNS that does the same job inside your virtual networks, and the method for finding out why a name does not resolve. DNS is behind a surprising share of "the site is down" tickets, so this is a skill you will use constantly.

## Lesson 1: Public and private IP addresses

Every network interface in a virtual network has a private address. A public address is a separate resource you attach only to things that must be reached from the internet.

### Key ideas
- A **private IP address** comes from the subnet's range (the private ranges from module 27, such as `10.0.0.0/8`). It works only inside the virtual network and networks connected to it.
- A **public IP address** is routable on the internet. In Azure it is its own resource that you associate with a network interface, a load balancer or another service. In AWS the equivalent is an **Elastic IP address** or an address assigned automatically at launch.
- Azure **Standard** public IP addresses are static: the address does not change while the resource exists. Basic SKU addresses were retired in September 2025, so new designs use Standard.
- A Standard public IP is **closed by default**: inbound traffic is dropped until a network security group allows it (module 28).
- A **static** address stays the same until you release it. A **dynamic** (auto-assigned) address can change when a VM is stopped and started, so never point a DNS record at one.
- Public addresses cost money in both clouds, including when they are not attached to anything. A public IP is not free "just in case".
- Prefer not to put a public address on a VM at all. Put the public address on a load balancer, gateway or bastion in front, and keep the VMs private.

### In practice
- Create a static Standard public IP in Azure and read the address:

```bash
az network public-ip create --resource-group rg-shop --name pip-shop \
  --sku Standard --allocation-method Static
az network public-ip show --resource-group rg-shop --name pip-shop --query ipAddress --output tsv
```

- The same in PowerShell:

```powershell
New-AzPublicIpAddress -ResourceGroupName rg-shop -Name pip-shop -Location eastus `
  -Sku Standard -AllocationMethod Static
(Get-AzPublicIpAddress -ResourceGroupName rg-shop -Name pip-shop).IpAddress
```

- In AWS, allocate an Elastic IP:

```bash
aws ec2 allocate-address --domain vpc
```

- Find public addresses that are not attached to anything, a common source of wasted cost:

```bash
az network public-ip list --query "[?ipConfiguration==null].{name:name, ip:ipAddress}" --output table
```

### Common mistakes
- Putting a public IP on every VM "to make it easy". Each one is a target on the internet.
- Pointing a DNS record at an address that can change.
- Leaving unattached public addresses running after a project ends.
- Mixing up the VM's private address (seen inside the VM with `ipconfig`) with its public address, which the guest operating system never sees.

### Key terms
- **Private IP address**: an address from a private range, reachable only inside connected networks.
- **Public IP address**: an internet-routable address, a separate resource in Azure.
- **Elastic IP**: AWS's static public IPv4 address that you own until you release it.
- **Static and dynamic allocation**: whether an address stays fixed or may change.

## Lesson 2: Hosting a DNS zone

DNS maps names to records. A **zone** holds the records for one domain, and a cloud DNS service hosts that zone on name servers around the world.

### Key ideas
- A **domain** such as `example.com` is registered with a **registrar**. A **DNS zone** holds its records and is hosted on **name servers**. These are separate jobs: you can register a domain in one place and host its zone in another.
- **Azure DNS** and **Amazon Route 53** both host public zones. Route 53 is also a domain registrar.
- Creating a zone gives you a set of name servers (four in both services). The zone does nothing for the internet until the domain's **NS records at the registrar** point to those name servers. This step is called **delegation**.
- Every zone has an **SOA** record and **NS** records created for you. Do not delete them.
- Every record has a **TTL** (time to live), in seconds. Resolvers around the world cache the answer for that long. Records often default to 3600 (one hour).
- Access to a zone should be limited with role-based access control: a mistake in a zone can take down every service on the domain.

### In practice
- Create a public zone in Azure DNS and list the name servers to enter at the registrar:

```bash
az network dns zone create --resource-group rg-dns --name example.com
az network dns zone show --resource-group rg-dns --name example.com --query nameServers
```

- In PowerShell:

```powershell
New-AzDnsZone -ResourceGroupName rg-dns -Name example.com
(Get-AzDnsZone -ResourceGroupName rg-dns -Name example.com).NameServers
```

- In AWS, create a public hosted zone:

```bash
aws route53 create-hosted-zone --name example.com --caller-reference "example-com-001"
```

- Check that delegation is in place by asking the internet which name servers answer for the domain:

```bash
dig NS example.com +short
```

### Common mistakes
- Creating the zone and forgetting to update the name servers at the registrar, so the new records are never used.
- Creating the same zone twice and entering the name servers of the wrong one.
- Deleting the zone to "start over" without checking what else depends on it.
- Changing records on a production zone without noting the old values first.

### Key terms
- **Zone**: the set of DNS records for a domain, hosted on name servers.
- **Registrar**: the company where a domain name is registered.
- **Delegation**: pointing the domain's NS records at the zone's name servers.
- **TTL**: how long, in seconds, a DNS answer may be cached.

## Lesson 3: Records for a web app

Once the zone is live, a few record types do nearly all the work for a website.

### Key ideas
- An **A record** maps a name to an IPv4 address. An **AAAA record** does the same for IPv6.
- A **CNAME record** maps a name to another name, for example `www.example.com` to `shop-app.azurewebsites.net`. The resolver then looks up the second name.
- A CNAME cannot exist at the same name as any other record, and it cannot be placed at the **zone apex** (`example.com` itself), because the apex must hold the SOA and NS records. Use an A record there.
- Azure DNS and Route 53 each offer an **alias record** that works at the apex. It points a name at a cloud resource (a public IP, a load balancer, a CDN endpoint) and follows that resource if its address changes.
- Other useful records: **MX** (where mail goes), **TXT** (text, used to prove you own a domain and for email policy) and **NS** (delegation).
- **Change safely.** Resolvers cache the old answer for the old TTL. Lower the TTL (for example to 300 seconds) at least one old-TTL period before the change, switch the record, check it, and raise the TTL again later.
- Keep the old server running until the change has been verified, so you can switch back.

### In practice
- Add an A record for `shop` with a short TTL in Azure DNS (the address is in the documentation range):

```bash
az network dns record-set a create --resource-group rg-dns --zone-name example.com \
  --name shop --ttl 300
az network dns record-set a add-record --resource-group rg-dns --zone-name example.com \
  --record-set-name shop --ipv4-address 203.0.113.10
```

- Add a CNAME for `www`:

```bash
az network dns record-set cname set-record --resource-group rg-dns --zone-name example.com \
  --record-set-name www --cname shop.example.com
```

- In Route 53, changes are submitted as a JSON change batch. Save this as `change.json`:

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

- Test the answer straight from one of the zone's own name servers, which ignores caches:

```bash
dig @ns1-01.azure-dns.com shop.example.com A +short
```

### Common mistakes
- Trying to create a CNAME at the apex or next to another record at the same name.
- Changing a record that has a one-hour TTL and expecting the whole internet to follow in seconds.
- Typing the target of a CNAME wrongly, so the name resolves to nothing.
- Deleting the old server the moment the record changes, with no way back.

### Key terms
- **A and AAAA record**: maps a name to an IPv4 or IPv6 address.
- **CNAME record**: maps a name to another name.
- **Zone apex**: the bare domain, such as `example.com`.
- **Alias record**: a cloud record type that points a name at a cloud resource and can be used at the apex.

## Lesson 4: Private DNS zones

Inside your own networks you want names like `db01.corp.internal` that resolve to private addresses and never appear on the internet.

### Key ideas
- A **private DNS zone** answers only for the virtual networks (VPCs) linked to it. Outside those networks the names do not exist.
- In Azure, you create a **private DNS zone** and add a **virtual network link** to each network that should use it. In AWS you create a **private hosted zone** and associate it with each VPC.
- Azure **auto-registration** is an option on a link: VMs in that network get a record created and removed automatically. A virtual network can have only one link with auto-registration, though it can have many links without it.
- By default, VMs use the cloud's own resolver (Azure's is at `168.63.129.16`, and AWS's is at the VPC's base address plus two). It answers for private zones and for public names.
- In AWS, the VPC must have DNS support and DNS hostnames turned on for private hosted zones to work.
- Private zones are also how **private endpoints** work. A service such as storage gets a private address inside your network, and a private zone makes its normal name resolve to that address.
- Names inside the zone do not resolve from the internet or from an unlinked network. That is the point, and also the first thing to check when a name does not work.

### In practice
- Create a private zone in Azure and link it to a virtual network with auto-registration:

```bash
az network private-dns zone create --resource-group rg-dns --name corp.example.internal
az network private-dns link vnet create --resource-group rg-dns \
  --zone-name corp.example.internal --name link-vnet-core \
  --virtual-network vnet-core --registration-enabled true
```

- Add a record by hand for a service that is not a VM:

```bash
az network private-dns record-set a add-record --resource-group rg-dns \
  --zone-name corp.example.internal --record-set-name db01 --ipv4-address 10.20.2.10
```

- In AWS, create a private hosted zone for a VPC:

```bash
aws route53 create-hosted-zone --name corp.example.internal \
  --vpc VPCRegion=us-east-1,VPCId=vpc-0abc1234 --caller-reference "corp-internal-001"
```

- From a VM inside the linked network, check the name:

```powershell
Resolve-DnsName db01.corp.example.internal
```

### Common mistakes
- Creating a private zone and forgetting to link it, so nothing resolves.
- Expecting a private zone to answer for networks that are only peered with a linked one. Peering does not share the link; each network needs its own.
- Using the same zone name publicly and privately without thinking about which one answers where.
- Setting a custom DNS server on a network and forgetting that it must forward cloud names to the cloud resolver.

### Key terms
- **Private DNS zone / private hosted zone**: a zone that answers only for linked networks.
- **Virtual network link**: connects a private zone to a virtual network.
- **Auto-registration**: VM records created and removed automatically.
- **Resolver**: the service a machine asks to look up names.

## Lesson 5: Troubleshooting name resolution

When something "cannot be reached", first find out whether the name resolves. Then check whether the address answers. Separate the two problems.

### Key ideas
- Work in order: **does the name resolve, to what, from where, and does the address then respond?** A name that resolves to the wrong address looks like an outage.
- Test from the place the user is. A name can resolve on the internet and fail inside the virtual network, or the reverse.
- Check what the **machine's own resolver** returns, then ask a **specific server** directly. If the two differ, something between them is caching or intercepting.
- Common causes: the record is wrong or missing, delegation was not updated, a TTL means the old answer is still cached, a CNAME points at a name that does not exist, a private zone is not linked, or a custom DNS server does not forward.
- A resolver can also cache a **negative answer** (the name does not exist). Creating the record does not help until that cached failure expires.
- Once the name resolves correctly, a failure to connect is a different problem: use the routing and security rule checks from modules 28 and 29.
- Write down what you saw: the name, the resolver asked, the answer, the TTL and the time. This is the evidence for a ticket.

### In practice
- On Windows, ask the machine's own resolver, then a specific public one:

```powershell
Resolve-DnsName shop.example.com -Type A
Resolve-DnsName shop.example.com -Type A -Server 1.1.1.1
```

- Clear the local cache after a change:

```powershell
ipconfig /flushdns
```

- On Linux or macOS, and to see TTLs and the chain of CNAMEs:

```bash
dig shop.example.com A
dig shop.example.com A +trace
```

- Check that the address then answers on the web port:

```powershell
Test-NetConnection shop.example.com -Port 443
```

- A simple record for the ticket:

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

### Key terms
- **Authoritative server**: the name server that holds the zone and gives the definitive answer.
- **Cache**: a stored answer reused until its TTL runs out.
- **Negative caching**: remembering that a name does not exist.
- **Propagation**: the time it takes for cached old answers to expire after a change.
