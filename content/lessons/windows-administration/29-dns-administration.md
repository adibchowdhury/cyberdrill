# Module 29: DNS Administration

## Lesson 1: Zones

Active Directory depends on DNS. Domain controllers advertise themselves in DNS, and every domain-joined computer uses DNS to find them before it can sign in. If DNS is wrong, sign-in, Group Policy and file shares all fail in confusing ways. On Windows Server, the **DNS Server role** hosts that service, and a **zone** is the unit you manage.

### Key ideas
- A **zone** is a portion of the DNS namespace that one server is responsible for. A zone for `harborline.local` holds the records for names in that domain.
- A **forward lookup zone** maps names to IP addresses. A **reverse lookup zone** maps addresses back to names (covered in lesson 4).
- A **primary zone** holds the editable copy. A **secondary zone** is a read-only copy transferred from another server. A **stub zone** holds only the records needed to find the zone's name servers.
- An **Active Directory-integrated zone** is stored in the AD database instead of a zone file. It replicates with AD, every domain controller running DNS can accept changes, and it supports **secure dynamic updates**. A file-based zone lives in a `.dns` file under `C:\Windows\System32\dns`.
- Replication scope controls which domain controllers get an AD-integrated zone, for example all DNS servers in the domain or all in the forest.
- Each zone has an **SOA** (start of authority) record and **NS** records that name the servers responsible for it.
- Installing the AD DS role on a domain controller usually offers to install DNS and create the zone for you.

### In practice
- Install the role and the management tools:

```powershell
Install-WindowsFeature DNS -IncludeManagementTools
```

- Open **DNS Manager** (`dnsmgmt.msc`) from Server Manager's Tools menu. Expand the server, then **Forward Lookup Zones**.
- List and create zones from PowerShell:

```powershell
Get-DnsServerZone
Add-DnsServerPrimaryZone -Name "harborline.local" -ReplicationScope "Domain"
```

- Check that a domain controller has registered its records. Under the zone, look for the `_msdcs`, `_sites`, `_tcp` and `_udp` folders. If they are missing, the domain controller cannot be found by clients.

### Common mistakes
- Pointing domain-joined computers at a public DNS server such as an ISP address. They cannot find the domain controllers there. Point them at your internal DNS servers.
- Creating a file-based zone when an AD-integrated one was needed, then wondering why secure dynamic updates is not available.
- Deleting the `_msdcs` or `_tcp` folders. These hold the service records AD needs.
- Leaving a single DNS server. If it goes down, everything that depends on names goes with it.

### Key terms
- **Zone**: the part of the DNS namespace one server is authoritative for.
- **Primary, secondary and stub zones**: editable copy, read-only copy and name-server-only copy.
- **AD-integrated zone**: a zone stored in and replicated by Active Directory.
- **SOA and NS records**: the zone's start of authority and the servers that answer for it.

## Lesson 2: Record types

A zone is a set of **resource records**. Each record answers one kind of question. Fixing name resolution mostly means finding the wrong record and correcting it.

SRV records are how clients find a domain controller. In the diagram, a client asks DNS for the SRV record, gets every domain controller back and then contacts the one in its own site.

{{visual:dc-locator-srv}}

### Key ideas
- **A** record: a name to an IPv4 address. **AAAA** record: a name to an IPv6 address.
- **CNAME** record: an alias that points one name at another name, not at an address. `intranet` can point to `HQ-APP01`, so you only update the address in one place.
- **MX** record: names the mail servers for a domain, with a priority number. **TXT** record: free text, often used for email authentication and domain verification.
- **SRV** record: names the server and port for a service. AD uses them heavily, for example `_ldap._tcp` and `_kerberos._tcp`.
- **PTR** record: an address back to a name, in a reverse zone.
- **NS** and **SOA** records describe the zone itself.
- Every record has a **TTL** (time to live): how long other servers may cache it. A long TTL reduces traffic but means changes take longer to be seen. Lower the TTL before a planned change.
- A **stale record** is a record for something that has moved or no longer exists. Old A records for retired or re-addressed servers are a common cause of "it resolves to the wrong address".
- A CNAME cannot sit at the same name as another record of a different type, and it cannot point to a name that does not exist and expect traffic to work.

### In practice
- View the records in a zone:

```powershell
Get-DnsServerResourceRecord -ZoneName "harborline.local"
```

- Add an A record and an alias:

```powershell
Add-DnsServerResourceRecordA -ZoneName "harborline.local" -Name "HQ-APP01" -IPv4Address "10.20.30.15"
Add-DnsServerResourceRecordCName -ZoneName "harborline.local" -Name "intranet" -HostNameAlias "HQ-APP01.harborline.local."
```

- Remove a wrong record, then add the right one:

```powershell
Remove-DnsServerResourceRecord -ZoneName "harborline.local" -Name "HQ-APP01" -RRType "A" -Force
```

- In DNS Manager, right-click a zone and use **New Host (A or AAAA)** or **New Alias (CNAME)**. Tick **Create associated pointer (PTR) record** to fill the reverse zone at the same time.
- Use `nslookup HQ-APP01.harborline.local` to confirm the answer after the change. A client that cached the old answer may need `ipconfig /flushdns`.

### Common mistakes
- Adding a second A record with the new address and leaving the old one. DNS then returns both, and some users still reach the old server.
- Pointing a CNAME at an IP address. A CNAME target must be a name.
- Forgetting the trailing dot on a fully qualified name in PowerShell, so the name is treated as relative.
- Changing a record with a long TTL and expecting everyone to see it at once.

### Key terms
- **Resource record**: one entry in a zone, such as A or CNAME.
- **CNAME**: an alias from one name to another name.
- **SRV record**: a record that locates a service and its port.
- **TTL**: how long a record may be cached.
- **Stale record**: a record that no longer matches reality.

## Lesson 3: Forwarders

Your DNS server is authoritative for your own zones, but users also look up names such as `microsoft.com`. The server does not know those. It needs a way to ask someone who does.

### Key ideas
- A DNS server answers from its own zones first, then from its cache. For anything else it **resolves recursively**.
- A **forwarder** is another DNS server that your server hands those queries to, such as your ISP's resolver or a public resolver your organization approves. The forwarder does the work and returns the answer.
- If no forwarder is set, or none answers, the server uses **root hints**: a list of the root servers it starts from to walk down the DNS tree itself. This works but is slower and needs outbound DNS access.
- A **conditional forwarder** sends queries for one specific domain to a specific server. It is how you resolve names in a partner company's domain or another forest.
- Forwarders are set per server, or in a conditional forwarder entry for one domain. Several can be listed, and the server tries them in order.
- Internal clients should ask only your internal DNS servers. Those servers forward outward. That keeps internal names private and lets you control and log what leaves.
- The server caches answers for the record's TTL, so repeated lookups are fast.

### In practice
- In DNS Manager, right-click the server, choose **Properties**, then the **Forwarders** tab, and add the addresses. Or from PowerShell:

```powershell
Set-DnsServerForwarder -IPAddress 203.0.113.53, 203.0.113.54
Get-DnsServerForwarder
```

- Add a conditional forwarder for a partner domain (the addresses here are documentation examples):

```powershell
Add-DnsServerConditionalForwarderZone -Name "partner.example" -MasterServers 192.0.2.10
```

- Test that outside names resolve through the server:

```powershell
Resolve-DnsName www.example.com -Server 10.20.30.10
```

### Common mistakes
- Setting a client's DNS to a public resolver as a "backup". It may answer for outside names but cannot answer for internal ones, so lookups fail at random.
- Listing a forwarder that is unreachable, and getting slow name resolution while the server waits for a timeout.
- Forgetting that a conditional forwarder needs a route and a firewall rule to reach the other network.
- Using forwarders to fix an internal name. Internal names belong in internal zones.

### Key terms
- **Forwarder**: a DNS server that your server passes unknown queries to.
- **Conditional forwarder**: a forwarder used only for one named domain.
- **Root hints**: the list of root servers used when no forwarder answers.
- **Recursion**: the server doing the work of finding a full answer for a client.

## Lesson 4: Reverse lookup zones

Most lookups go from a name to an address. Sometimes you need the opposite: a log shows `10.20.30.15` and you want to know which machine that is. Reverse lookup zones answer that.

### Key ideas
- A reverse zone is named from the network, with the octets written backwards and `.in-addr.arpa` added. The network `10.20.30.0/24` becomes `30.20.10.in-addr.arpa`.
- Inside it, each address is a **PTR** record. The record for `10.20.30.15` is named `15`.
- Reverse zones are used by logging, security tools and some applications, and by mail servers that check that a sending address has a name. A missing PTR is rarely a visible failure for ordinary users, so it is easy to leave undone.
- IPv6 reverse zones use `ip6.arpa`, with the address written one hexadecimal digit at a time.
- A reverse zone covers one network. A `/24` is simplest to manage, because each zone lines up with a whole octet. Other sizes need extra care and are less common in a small domain.
- A PTR record can be created automatically when a host registers itself (lesson 5), or you can create it by hand.

### In practice
- Create the zone in DNS Manager with **New Zone**, choose **Reverse Lookup Zone**, enter the network ID `10.20.30`, and select secure dynamic updates. Or in PowerShell:

```powershell
Add-DnsServerPrimaryZone -NetworkId "10.20.30.0/24" -ReplicationScope "Domain" -DynamicUpdate Secure
```

- Add a PTR record by hand:

```powershell
Add-DnsServerResourceRecordPtr -ZoneName "30.20.10.in-addr.arpa" -Name "15" -PtrDomainName "HQ-APP01.harborline.local."
```

- Check it from a client:

```cmd
nslookup 10.20.30.15
```

### Common mistakes
- Writing the network ID in the wrong order. The zone for `10.20.30.0/24` is `30.20.10.in-addr.arpa`, not `10.20.30.in-addr.arpa`.
- Creating the reverse zone after the hosts registered, then finding it empty. Hosts add their PTR record the next time they update, or you can add it by hand.
- Leaving old PTR records after a server is re-addressed, so two names claim one address.
- Expecting a reverse zone to fix a forward problem. They are separate zones.

### Key terms
- **Reverse lookup zone**: a zone that maps addresses to names.
- **PTR record**: the record that holds the name for an address.
- **in-addr.arpa**: the special domain used for IPv4 reverse lookups.

## Lesson 5: Dynamic updates

Computers change addresses and names. If an administrator had to edit DNS for every laptop and server, the records would always be out of date. **Dynamic updates** let clients register and update their own records.

### Key ideas
- With dynamic updates, a client sends its name and address to the DNS server, which writes or changes the A and PTR records.
- A zone has three settings: **None** (no dynamic updates), **Nonsecure and secure** (any client may update, which is risky), and **Secure only** (only authenticated, domain-joined clients may update). Secure only is available only for AD-integrated zones.
- With secure updates, the record's owner is the computer that created it. Another computer cannot overwrite it, which stops a rogue machine from taking over a server's name.
- Windows clients register on startup, when their address changes, and about every 24 hours. Servers that get addresses from DHCP can have DHCP register records for them instead (see module 30).
- **Scavenging** removes stale records. It uses a **no-refresh interval** and a **refresh interval** (7 days each by default) to decide when a record has not been refreshed. Scavenging is off by default. You turn it on for the zone and for at least one server.
- Records you created by hand are **static**. Scavenging does not remove them unless you change them to dynamic.
- Turning on scavenging with intervals that are too short can delete valid records. Use the defaults unless you have a reason.

### In practice
- Set a zone to accept secure updates only:

```powershell
Set-DnsServerPrimaryZone -Name "harborline.local" -DynamicUpdate Secure
```

- In DNS Manager, open the zone's **Properties** and look at the **Dynamic updates** drop-down on the General tab, and at **Aging** for scavenging.
- Make a client register again:

```cmd
ipconfig /registerdns
```

- Enable aging on a zone and scavenging on a server:

```powershell
Set-DnsServerZoneAging -Name "harborline.local" -Aging $true
Set-DnsServerScavenging -ScavengingState $true -ScavengingInterval 7.00:00:00
```

### Common mistakes
- Allowing nonsecure updates because secure updates "did not work". The usual cause is a non-domain-joined device or a file-based zone, not a reason to weaken security.
- Never turning on scavenging, so old records pile up and cause wrong answers.
- Turning on scavenging without understanding it, and then losing records that were still in use.
- Expecting a static record to age out.

### Key terms
- **Dynamic update**: a client registering its own DNS records.
- **Secure dynamic update**: an update that must be authenticated, so only the record's owner can change it.
- **Scavenging**: automatically deleting stale dynamic records.
- **Refresh interval**: how long a record can go without being refreshed before it can be removed.

## Lesson 6: Troubleshoot DNS

When someone says "the network is down", it is often DNS. Test in a fixed order and you will find the cause quickly.

### Key ideas
- First work out whether the problem is **name resolution** or **connectivity**. If you can `ping 10.20.30.15` but not `ping HQ-APP01`, it is DNS.
- Then ask which names fail. Only outside names suggests forwarders or internet access. Only internal names suggests zones, records or the client's DNS setting. One name suggests a record.
- Check the client first. A wrong DNS server address or a stale cache causes many problems.
- Then check the server: is the DNS Server service running, does the zone exist, is the record right, and do the zone's NS records point to working servers?
- Use `nslookup` or `Resolve-DnsName` to ask a specific server. This separates "the client is asking the wrong server" from "the server has the wrong answer".
- The DNS **client cache** and the **server cache** can both hold old answers until the TTL runs out.
- `dcdiag /test:dns` checks DNS on a domain controller, and the **DNS** event log on the server records errors.

### In practice
- Check the client's settings and clear its cache:

```cmd
ipconfig /all
ipconfig /flushdns
```

- Ask a specific server for a name, and look at the answer:

```cmd
nslookup HQ-APP01.harborline.local 10.20.30.10
nslookup intranet.harborline.local
nslookup 10.20.30.15
```

```powershell
Resolve-DnsName intranet.harborline.local -Server 10.20.30.10
Clear-DnsClientCache
Get-DnsClientServerAddress
```

- On the server, check the service and the zone:

```powershell
Get-Service DNS
Get-DnsServerZone
Clear-DnsServerCache
dcdiag /test:dns
```

- Work down this list: client DNS address, client cache, the server answers at all, the zone exists, the record is right, forwarders work for outside names, reverse record is right.

### Common mistakes
- Changing many things at once, so you cannot tell what fixed it.
- Testing only with `ping`. `ping` uses the client cache and may use other name sources, so use `nslookup` or `Resolve-DnsName` to ask DNS directly.
- Forgetting the client cache after fixing a record, then concluding the fix failed.
- Reading the first `nslookup` line. It shows which server answered, and a wrong server there is the real problem.

### Key terms
- **nslookup**: a command-line tool that asks DNS servers a question.
- **Resolve-DnsName**: the PowerShell equivalent, with more detail.
- **Client cache**: answers kept on the computer, cleared with `ipconfig /flushdns`.
- **dcdiag**: a domain controller diagnostic tool, including DNS tests.

## Lesson 7: DNS security and split-brain DNS

DNS is trusted by everything on the network, so a wrong or poisoned answer sends users to the wrong place without any error. DNS is also often the one service that must face the internet. This lesson covers how to harden a DNS server, and how to serve one domain name with different answers inside and outside the company.

### Key ideas
- Start with **who may change records**. Use Active Directory-integrated zones with **Secure only** dynamic updates, so only authenticated domain members can register or change their own records. Never leave a zone on "Nonsecure and secure".
- **Zone transfers** copy a whole zone to another server, so an attacker who can request one gets a map of your network. Allow transfers only to the listed name servers, or turn them off if the zone is not copied anywhere.
- Do not let a public-facing DNS server be an **open resolver**. Turn off recursion on servers that answer the internet, and keep internal recursive servers reachable only from inside. Open resolvers are used to amplify denial-of-service attacks.
- **DNSSEC** adds digital signatures to a zone's records. A resolver that validates them can tell the answer is genuine and unchanged. It protects against forged answers, but it does not encrypt anything, and it does not hide what is asked. A signed zone needs key management and a trust anchor on the clients that validate.
- Keep **cache locking** at its default on Windows DNS servers, and turn on **response rate limiting** on a server that answers the internet, to blunt abuse. Restrict who may use the DNS Server's management tools, and watch the DNS audit and debug logs.
- **Split-brain DNS** (also called split-horizon) means the same domain name is answered differently depending on where the question comes from. Inside, `www.harborline.example` may resolve to a private address, and outside it resolves to the public one.
- Two ways to build it: run an **internal zone** with the same name on internal DNS servers and a separate **public zone** at the registrar or a public DNS service, or use **DNS policy** on one Windows Server 2016 or later server to answer by the client's subnet.
- With the internal-zone method, the internal zone must contain every name users need, including names that only exist publicly. A name that is missing inside will fail internally even though it works from home. Keep the two zones in step.
- Never publish internal names and addresses in the public zone. Keep private hostnames only in the internal zone.

### In practice
- Make a zone accept only secure dynamic updates:
  ```powershell
  Set-DnsServerPrimaryZone -Name harborline.local -DynamicUpdate Secure
  ```
- Limit zone transfers to the zone's own name servers (or turn them off):
  ```powershell
  Set-DnsServerPrimaryZone -Name harborline.local -SecureSecondaries TransferToZoneNameServer
  Set-DnsServerPrimaryZone -Name harborline.local -SecureSecondaries NoTransfer
  ```
- Turn off recursion on a server that answers the internet, and turn on response rate limiting:
  ```powershell
  Set-DnsServerRecursion -Enable $false
  Set-DnsServerResponseRateLimiting -Mode Enable
  ```
- Sign a zone with the default settings, and check it:
  ```powershell
  Invoke-DnsServerZoneSign -ZoneName harborline.example -SignWithDefault -Force
  Get-DnsServerDnsSecZoneSetting -ZoneName harborline.example
  ```
- Build split-brain DNS with an internal zone that has the same name as the public one:
  ```powershell
  Add-DnsServerPrimaryZone -Name harborline.example -ReplicationScope Domain -DynamicUpdate None
  Add-DnsServerResourceRecordA -ZoneName harborline.example -Name www -IPv4Address 10.20.30.50
  ```
  The public zone for `harborline.example` is hosted elsewhere and points `www` at a public address.
- Check each side gives its own answer. Run these from an internal client and from an outside network:
  ```powershell
  Resolve-DnsName www.harborline.example -Type A
  ```

### Common mistakes
- Leaving dynamic updates on "Nonsecure and secure", so any host can overwrite records.
- Allowing zone transfers to any server because "it was easier".
- Creating an internal zone with the public name and forgetting to copy the public records into it, so a public site or mail host stops resolving inside the company.
- Believing DNSSEC hides queries or encrypts traffic, or signing a zone without a plan for its keys.
- Putting internal server names and addresses in the public zone.

### Key terms
- **Secure dynamic update**: a record change that must come from an authenticated domain member.
- **Zone transfer**: copying a whole zone from one DNS server to another.
- **Open resolver**: a DNS server that answers recursive queries from anyone on the internet.
- **DNSSEC**: signatures on DNS records so resolvers can check an answer is genuine.
- **Split-brain DNS**: the same name answered differently for internal and external clients.
