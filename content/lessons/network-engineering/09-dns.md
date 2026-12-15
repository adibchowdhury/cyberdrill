# Module 9: DNS

People use names; networks use addresses. The Domain Name System (DNS) is the service that turns one into the other, and almost every network problem report starts with "the internet is down", which very often means "DNS is not answering". This module covers how a lookup works, the record types you will read every week, zones and authoritative servers, recursion and caching, and how to troubleshoot with `nslookup` and `dig`.

## Lesson 1: How DNS resolution works

When you type `www.example.com`, your computer needs an IP address before it can send a single packet. Finding it is called **name resolution**.

{{visual:dns-resolution}}

### Key ideas
- DNS is a **distributed, hierarchical database**. No single server knows every name. The hierarchy reads right to left: the **root** (an empty label, written as a final dot), then the **top-level domain** (TLD, such as `.com`), then the domain (`example`), then hosts inside it (`www`).
- The client (called a **stub resolver**) asks one configured server, usually a **recursive resolver** run by the ISP, the company or a public provider. The resolver does the work of finding the answer.
- If the resolver does not already have the answer, it asks the **root servers** where to find `.com`, then asks the `.com` servers where to find `example.com`, then asks the **authoritative** server for `example.com` for the actual address.
- Most queries use **UDP port 53**. Large responses and zone transfers use **TCP port 53**.
- Before asking the network at all, a client checks its own **DNS client cache** and, on Windows, the `hosts` file (`C:\Windows\System32\drivers\etc\hosts`).

### In practice
- See which DNS servers a Windows machine uses:

```powershell
Get-DnsClientServerAddress -AddressFamily IPv4
ipconfig /all
```

- Look at what the machine has cached and clear it:

```powershell
Get-DnsClientCache
Clear-DnsClientCache      # same as: ipconfig /flushdns
```

- A quick test of name resolution alone, separate from connectivity: `Resolve-DnsName www.example.com`.

### Common mistakes
- Assuming "no internet" means no connectivity. If `ping 8.8.8.8` works but `ping example.com` fails, the network is fine and DNS is the problem.
- Forgetting the `hosts` file. An old entry there overrides DNS for that name on that one machine.

### Key terms
- **Name resolution**: turning a name into an address.
- **Stub resolver**: the small DNS client built into the operating system.
- **Recursive resolver**: a server that finds answers on behalf of clients.
- **Root server**: a server at the top of the DNS hierarchy that points to the TLD servers.

## Lesson 2: Record types: A, AAAA, CNAME, MX, PTR, TXT

A DNS database is made of **resource records**. Each record has a name, a type, a value and a **TTL** (time to live, in seconds).

### Key ideas
- **A**: maps a name to an IPv4 address. `www.example.com. 3600 IN A 203.0.113.10`
- **AAAA**: maps a name to an IPv6 address.
- **CNAME**: makes one name an alias of another name (the canonical name). A CNAME points to a name, never directly to an address, and a name that has a CNAME cannot have other records alongside it.
- **MX**: names the mail servers for a domain, each with a **preference** number. Lower numbers are tried first.
- **PTR**: the reverse of an A record, mapping an address back to a name. Reverse lookups live in the special `in-addr.arpa` (IPv4) and `ip6.arpa` (IPv6) zones.
- **TXT**: free text, widely used for email security (SPF, DKIM, DMARC) and for proving you own a domain.
- Other types you will meet: **NS** (names the authoritative servers for a zone), **SOA** (start of authority, the zone's administrative details) and **SRV** (locates a service, used heavily by Active Directory).

### In practice
- Query a specific type on Windows:

```powershell
Resolve-DnsName example.com -Type MX
Resolve-DnsName example.com -Type TXT
Resolve-DnsName 8.8.8.8 -Type PTR
```

- Email delivery problems often trace to a missing or wrong MX record, or a mail server whose MX points at a name with no A record.

### Common mistakes
- Pointing a CNAME at an IP address. It must point at a name.
- Creating an A record but no PTR record, then wondering why a mail server rejects mail for failing reverse lookup.
- Changing a record and expecting the whole internet to see it at once. Caches keep the old answer until the TTL expires.

### Key terms
- **Resource record**: one entry in a DNS zone.
- **TTL**: how long, in seconds, an answer may be cached.
- **CNAME**: an alias from one name to another name.
- **PTR record**: maps an IP address back to a name.

## Lesson 3: Zones and authoritative servers

DNS is split up so that each organization manages only its own names. The unit of that split is the **zone**.

### Key ideas
- A **zone** is the portion of the namespace that one set of servers is responsible for. `example.com` can be one zone, or it can delegate `eu.example.com` to a different set of servers.
- An **authoritative server** holds the zone's records and gives definitive answers for it. A **primary** server holds the editable copy; **secondary** servers hold read-only copies kept in sync by a **zone transfer**. Having at least two authoritative servers avoids a single point of failure.
- **Delegation** is done with NS records: the parent zone (`.com`) lists the name servers for the child (`example.com`).
- A **forward lookup zone** maps names to addresses. A **reverse lookup zone** maps addresses to names.
- On a Windows network, the Active Directory domain controllers usually run the **DNS Server** role. Domain-joined computers find domain controllers through SRV records, so a broken internal DNS zone means logins fail even though the network is fine.
- **Split DNS** (also called split-horizon) gives internal clients the private address of a service and outside clients the public one, for the same name.

### In practice
- Find the authoritative servers for a domain:

```powershell
Resolve-DnsName example.com -Type NS
```

- On a Windows Server with the DNS role, list zones and records:

```powershell
Get-DnsServerZone
Get-DnsServerResourceRecord -ZoneName "corp.example.com"
Add-DnsServerResourceRecordA -ZoneName "corp.example.com" -Name "files01" -IPv4Address "10.0.0.20"
```

### Common mistakes
- Editing a secondary server's copy. Changes go on the primary and replicate out.
- Pointing domain-joined computers at a public DNS server such as `8.8.8.8`. Public servers know nothing about your internal zone, so computers cannot find the domain controller.
- Forgetting to create the reverse zone, then having no PTR records.

### Key terms
- **Zone**: a part of the DNS namespace managed as one unit.
- **Authoritative server**: a server that holds the real records for a zone.
- **Delegation**: handing a subdomain's management to other name servers.
- **Zone transfer**: copying a zone from a primary to a secondary server.

## Lesson 4: Recursion, forwarding and caching

Resolvers answer quickly because they remember. How they find answers, and how long they remember them, explains most "it works for me but not for them" DNS problems.

### Key ideas
- A **recursive query** asks the server to return the final answer or an error. Clients send these to their resolver. An **iterative query** accepts a referral ("ask these servers instead"). Resolvers use iterative queries when walking the hierarchy.
- A **forwarder** is a resolver that sends queries it cannot answer to another resolver instead of walking the hierarchy itself. A company DNS server often forwards everything outside its own zones to the ISP or a public resolver.
- **Caching** stores answers for their TTL. Resolvers also cache **negative answers**, such as "that name does not exist" (NXDOMAIN), for a period given by the zone's SOA record.
- A short TTL means changes spread fast but servers are queried more often. A long TTL reduces load but slows changes. Teams often lower the TTL a day before a planned migration.
- Clients cache too, and applications such as web browsers keep their own caches.
- **Round robin**: a name with several A records can return them in rotating order, spreading clients over several servers.

### In practice
- Check how long an answer will stay cached: run a lookup and read the TTL, which counts down on repeated queries to the same resolver.
- Add a forwarder on a Windows DNS server:

```powershell
Set-DnsServerForwarder -IPAddress 1.1.1.1, 8.8.8.8
Get-DnsServerForwarder
```

- After fixing a record, clear caches in order: the client (`ipconfig /flushdns`), then the resolver (`Clear-DnsServerCache` on a Windows DNS server).

### Common mistakes
- Fixing a record and testing from a machine that still holds the old cached answer.
- Setting a very long TTL on a record you expect to change.
- Listing a forwarder that is unreachable, so every external lookup times out.

### Key terms
- **Recursive query**: a request for a complete answer.
- **Forwarder**: a server that passes unresolved queries to another resolver.
- **Cache**: stored answers reused until their TTL ends.
- **NXDOMAIN**: the response meaning the name does not exist.

## Lesson 5: Troubleshoot DNS with nslookup and dig

DNS troubleshooting is mostly asking the right server the right question and comparing answers.

### Key ideas
- Separate the layers first: can the client reach the DNS server by IP address? Does the server answer? Is the answer correct? Is the application using the name you think it is?
- **nslookup** is built into Windows and Linux. **dig** is the standard Linux and macOS tool and gives more detail. On Windows, `Resolve-DnsName` is the PowerShell equivalent.
- Asking a specific server directly (rather than the default) shows whether the problem is the server or the data.
- Useful response codes: **NOERROR** (success, possibly with no data for that type), **NXDOMAIN** (the name does not exist) and **SERVFAIL** (the server could not get an answer, often a broken upstream or a bad zone).

### In practice
- Basic and targeted lookups:

```cmd
nslookup www.example.com
nslookup www.example.com 8.8.8.8
nslookup -type=MX example.com
nslookup 203.0.113.10
```

```bash
dig www.example.com
dig @8.8.8.8 www.example.com
dig example.com MX +short
dig -x 203.0.113.10
dig +trace www.example.com
```

- A working method:
  1. `ping` a known public IP address. If it fails, this is not DNS.
  2. `nslookup <name>` with the default server. Note which server answered.
  3. Repeat against a different resolver. If that works, the first server is the problem.
  4. Query the authoritative server from `Resolve-DnsName <domain> -Type NS`. If it is right there but wrong elsewhere, you are waiting on caches.
  5. Check the `hosts` file and the client's DNS server list for a typo.
- `dig +trace` follows the delegation chain from the root, showing exactly where it breaks.

### Common mistakes
- Trusting the first answer. Test against two resolvers.
- Reading "Non-authoritative answer" in `nslookup` as an error. It only means the answer came from a cache rather than the authoritative server.
- Forgetting IPv6: a machine can resolve AAAA records and prefer IPv6 even when IPv6 connectivity is broken.

### Key terms
- **nslookup**: a simple DNS query tool on Windows and Linux.
- **dig**: a detailed DNS query tool, standard on Linux and macOS.
- **SERVFAIL**: the server failed to produce an answer.
- **Non-authoritative answer**: an answer served from a cache.
