# Module 9: DNS

People use names; networks use addresses. The Domain Name System (DNS) is the service that turns one into the other, and a large share of "the internet is down" reports turn out to mean "DNS is not answering". This module covers how a lookup works, the record types you will read every week, zones and authoritative servers, recursion and caching, and how to troubleshoot with `nslookup`, `dig` and PowerShell. The example domain throughout is `example.com`, which is reserved for documentation, with addresses from the ranges reserved for the same purpose.

## Lesson 1: How DNS resolution works

Every packet on an IP network is sent to an address such as `203.0.113.10`, but nobody types addresses into a browser. We type `www.example.com`. Something has to translate, and it has to do so billions of times a day for every website, mail server and login. DNS is that translator. By the end of this lesson you should be able to follow a lookup from the moment you press Enter until your computer holds an address, and say which machine answered each question along the way.

### Why names need a system

Early networks solved this with a single file. Every computer kept a list of names and addresses, and one site distributed the master copy. That worked for a few hundred machines and fell apart as soon as the network grew: the file became huge, was always out of date, and everyone depended on one place. DNS replaced it with a **distributed database**. The data is spread across millions of servers, each responsible for a small part, and no server needs to know everything. The process of turning a name into an address is called **name resolution**.

Distribution only works if there is a rule for who is responsible for what. DNS names are built as a tree. Read `www.example.com.` from right to left. The final dot stands for the **root**, the top of the tree, which has no name of its own. Below it come the **top-level domains**, or **TLDs**, such as `com`, `org` and `uk`. Below `com` sits `example`, a domain someone registered. Below that, the owner of `example.com` creates names such as `www` or `mail` for individual machines. Each level is separated by a dot, and each part is called a **label**. Whoever runs a level decides what exists beneath it, and that is how no single organisation has to manage the whole thing.

### The three roles in a lookup

Three kinds of machine take part, and keeping them apart makes everything else easier.

The first is the **stub resolver**: the small piece of DNS software inside your own operating system. It knows how to ask a question but not how to hunt for the answer. It is configured with the address of one or two DNS servers and sends all its questions to them.

The second is the **recursive resolver**, sometimes just called the DNS server. This is the machine the stub resolver is configured to use. Your internet provider runs one, your company probably runs one, and public ones exist too. Its job is to do the legwork: when it does not know an answer, it goes and finds it, then returns the finished result to the client.

The third is the **authoritative server**. This is a server that holds the real records for a domain and answers with the owner's own data rather than repeating something it heard. The servers for `example.com` are authoritative for `example.com` and for nothing else.

### Following one lookup

Suppose a laptop on the office network opens `www.example.com`. The picture below shows the same steps; follow the arrows from left to right. The list after it describes each step in words, including what is checked before any network traffic is sent, since that is where many problems hide.

{{visual:dns-resolution}}

1. The browser asks the operating system for an address. Before sending anything over the network, the stub resolver checks two local places: its own **DNS client cache**, which remembers recent answers, and the **hosts file**, a plain text list of names and addresses an administrator can edit by hand. On Windows the hosts file is `C:\Windows\System32\drivers\etc\hosts`. If either has the name, the lookup ends here.
2. With no local answer, the stub resolver sends a query to the recursive resolver, say `10.0.0.2`, asking for the address of `www.example.com`.
3. The recursive resolver checks its own cache. If another user looked up the same name a minute ago, it replies immediately. Otherwise it starts at the top of the tree. It asks one of the **root servers**, which are the starting points of DNS, and the root does not know `www.example.com`. What it knows is who runs `com`, so it replies with a **referral**: "ask these servers for `com`."
4. The resolver asks a `com` server. That server does not know the address either, but it knows which servers are responsible for `example.com`, and it refers the resolver on again.
5. The resolver asks an authoritative server for `example.com`, which finally answers: `www.example.com` is `203.0.113.10`.
6. The resolver stores the answer in its cache and returns it to the laptop, which also caches it and hands the address to the browser. The browser can now open a connection.

On a warm cache the whole thing takes a few milliseconds, because most of the steps are skipped. On a cold cache the resolver may make three or four trips across the internet, which still usually finishes in well under a second.

### What travels on the wire

DNS questions are tiny, so they normally use **UDP port 53**. UDP sends a single message with no connection set-up, which suits a quick question and a quick answer. Port numbers and the differences between UDP and TCP are covered in module 8. If an answer is too large for one UDP message, the server marks it as truncated and the client repeats the question over **TCP port 53**. Full zone transfers, covered in lesson 3, also use TCP. The consequence for a firewall is simple: a rule that allows only UDP 53 will mostly work and then fail on large answers, which is a confusing fault to find later.

### Reading the hierarchy as an administrator

The tree explains many things you will see at work. A company that owns `example.com` controls everything under it and can add `vpn.example.com` or `hr.eu.example.com` without asking anyone, but it cannot create a name under `.com` directly: it has to register a domain through a registrar, which causes the `com` servers to point to its authoritative servers. On a private network, the same structure is used for internal names such as `corp.example.com`, which are answered by servers inside the company and are invisible from outside.

### In practice

- Your help desk gets a ticket: "I can't reach the intranet but my phone's fine." First find out which DNS servers the Windows machine is using:

```powershell
Get-DnsClientServerAddress -AddressFamily IPv4
ipconfig /all
```

The first command lists the servers per network adapter; the second shows the same under "DNS Servers" along with the rest of the IP configuration. If the list holds an address you do not recognise, you have a lead.

- See what the machine has remembered, and clear it when it holds something stale:

```powershell
Get-DnsClientCache
Clear-DnsClientCache      # same as: ipconfig /flushdns
```

- Test name resolution on its own, without involving the application:

```powershell
Resolve-DnsName www.example.com
```

A result with an `IPAddress` column means DNS works. An error such as "DNS name does not exist" means the server answered but has no such name.

### Common mistakes

- Treating "no internet" as "no connectivity". If `ping 8.8.8.8` works but `ping example.com` fails, the network is fine and only name resolution is broken.
- Forgetting the hosts file. An old entry there overrides DNS for that name on that one machine, so only that computer misbehaves.
- Confusing the resolver with the authoritative server. Your own resolver finds answers; it does not own them.

### Key ideas

- DNS is a distributed, hierarchical database: root, then TLD, then domain, then host, read right to left.
- A stub resolver asks a recursive resolver, which walks root, TLD and authoritative servers and returns the final answer.
- Clients and resolvers check caches and the hosts file before asking the network.
- Queries use UDP port 53, switching to TCP port 53 for large answers and zone transfers.

### Key terms

- **Name resolution**: turning a name into an address.
- **Stub resolver**: the small DNS client built into the operating system.
- **Recursive resolver**: a server that finds answers on behalf of clients.
- **Root server**: a server at the top of the DNS hierarchy that points to the TLD servers.
- **Authoritative server**: a server that holds the real records for a domain.
- **Referral**: a reply that says which servers to ask next.
- **Hosts file**: a local text file of names and addresses checked before DNS.

## Lesson 2: Record types: A, AAAA, CNAME, MX, PTR, TXT

Knowing that a server returns "an answer" is not enough, because a domain has to say many different things. Where is the website? Where does email go? Which text proves the owner controls the domain? DNS stores each kind of fact as a separate type of entry, and you pick which one to ask for. This lesson teaches the types you will see in almost every job, how to read them, and the rules that stop them being combined badly.

### Anatomy of a resource record

A DNS database is made of **resource records**. Each one has the same five parts. Here is a typical record as it appears in a zone file or in tool output:

```
www.example.com.   3600   IN   A   203.0.113.10
```

From left to right: the **name** the record is about, the **TTL** (time to live, in seconds) saying how long others may remember it, the **class** (`IN` for the internet, which is the only one you will use), the **type** (`A`), and the **value** (`203.0.113.10`). Asking DNS a question means supplying a name and a type, such as "the A record for `www.example.com`". The type matters: a name can hold several different types at once, and each lookup returns only the type you asked for.

### A and AAAA: names to addresses

The **A record** maps a name to an IPv4 address, the type of address covered in module 5. This is the record behind most website lookups. The **AAAA record**, pronounced "quad-A", does the same for an IPv6 address, which module 7 covers. The name is four times as long as `A` because an IPv6 address is four times as long as an IPv4 one. A name can have both. A computer that supports both address families asks for both and typically prefers IPv6 when it works.

A name can also have several A records at once. Then the server returns all of them, often in a different order each time, so clients are spread across several machines. This is called **round robin**, a simple way to share load that you will meet again in lesson 4.

### CNAME: an alias

Sometimes one name should simply mean "whatever that other name is". A **CNAME** (canonical name) record makes `shop.example.com` an alias for `example.myshop-provider.net`. A resolver that receives a CNAME restarts the lookup for the target name and returns the final address. This is how a company points its own name at a hosting provider without copying the provider's address, so if the provider moves servers, nothing needs to change.

Two rules cause most CNAME mistakes. A CNAME must point to another name, never to an IP address. And a name that has a CNAME cannot have any other record type alongside it, because the CNAME says "everything about this name is the same as that name". That second rule is why you cannot place a CNAME on the bare domain `example.com`: that name must also carry NS and SOA records. Some DNS providers offer a special alias feature to work around this, but that is a provider feature, not standard DNS.

### MX: where mail goes

When you send email to `sam@example.com`, the sending server looks up the **MX** (mail exchanger) records for `example.com`. Each one names a mail server and carries a **preference** number:

```
example.com.   3600   IN   MX   10 mail1.example.com.
example.com.   3600   IN   MX   20 mail2.example.com.
```

A sender tries the lowest preference number first, so `mail1` is the main server and `mail2` is the fallback. Notice that an MX record points to a **name**, not an address, and that name must itself have an A or AAAA record. An MX that points at a name with no address record is a classic reason that mail silently fails.

### PTR: from address back to name

Forward lookups turn names into addresses. A **PTR** (pointer) record goes the other way, mapping an address back to a name; this is a **reverse lookup**. The data lives in special zones. For IPv4 the address is written backwards under `in-addr.arpa`, so `203.0.113.10` becomes `10.113.0.203.in-addr.arpa`. IPv6 uses `ip6.arpa`. Reversing the order matches how DNS delegation works: the most general part, the network, sits closest to the root. Mail servers often check that the sending address has a PTR record, and many reject mail from addresses without one. Security tools also use reverse lookups to turn addresses in logs into readable names.

### TXT, NS, SOA and SRV

A **TXT** record holds free text, and email authentication depends on it: **SPF**, **DKIM** and **DMARC** policies, which say which servers may send mail for the domain, are all published as TXT records. Cloud and software vendors also ask you to add a TXT record with a random string to prove you own a domain.

Three more types make DNS itself work. An **NS** record names the authoritative servers for a zone. An **SOA** (start of authority) record holds the zone's administrative details, including a serial number that changes with every edit. An **SRV** record locates a service by name, port and priority, and Active Directory relies on it heavily so that computers can find domain controllers. Lesson 3 returns to NS and SOA.

### In practice

- A new staff member does not receive external mail. Check the MX records and make sure each target resolves:

```powershell
Resolve-DnsName example.com -Type MX
Resolve-DnsName mail1.example.com -Type A
```

The `-Type` option selects the record type. The first command should list your mail servers with preferences; the second proves that the name in the MX has an address.

- Prove a verification string is published:

```powershell
Resolve-DnsName example.com -Type TXT
```

- Do a reverse lookup, which takes the address, not a name:

```powershell
Resolve-DnsName 8.8.8.8 -Type PTR
```

### Common mistakes

- Pointing a CNAME at an IP address. It must point at a name.
- Putting a CNAME on the bare domain, or next to an MX or TXT record on the same name.
- Creating an A record but no PTR record, then wondering why a mail server rejects the mail for failing reverse lookup.
- Changing a record and expecting everyone to see it at once. Caches keep the old answer until the TTL runs out.

### Key ideas

- A record has a name, TTL, class, type and value, and a lookup asks for one name and one type.
- A and AAAA give IPv4 and IPv6 addresses; CNAME aliases one name to another name.
- MX names mail servers, lowest preference first; TXT carries text such as SPF and ownership proofs.
- PTR answers reverse lookups from special `in-addr.arpa` and `ip6.arpa` zones.

### Key terms

- **Resource record**: one entry in a DNS zone.
- **TTL**: how long, in seconds, an answer may be cached.
- **CNAME**: an alias from one name to another name.
- **MX record**: names a mail server for a domain, with a preference number.
- **PTR record**: maps an IP address back to a name.
- **TXT record**: free text attached to a name, used for email security and ownership checks.
- **SRV record**: locates a service by host and port.

## Lesson 3: Zones and authoritative servers

If one organisation had to store every record in DNS, it would be both overwhelmed and in charge of everyone's names. DNS avoids this by splitting the namespace into pieces, each owned by whoever is responsible for those names. This lesson explains those pieces, the servers that hold them, how one piece is handed to another team, and how a Windows network uses them.

### Zones and delegation

A **zone** is the portion of the namespace that one set of servers manages as a unit. The owner of `example.com` might run the whole domain as a single zone. If the European office wants its own administrators, the company can create `eu.example.com` as a separate zone run by other servers. Handing a subdomain over like this is called **delegation**.

Delegation is done with **NS records**. Inside the `example.com` zone, a pair of NS records for the name `eu` list the servers now responsible for `eu.example.com`. Anyone looking up a name under `eu` is sent there with a referral, exactly like the root and `com` referrals in lesson 1. The same mechanism lets `com` hand `example.com` to the company: that is what registering a domain really does. Note the difference between a domain and a zone: a domain is a branch of the naming tree, while a zone is the part of that branch one set of servers is in charge of. Once `eu` is delegated, `eu.example.com` is still part of the `example.com` domain, but it is no longer in the `example.com` zone.

### Authoritative servers, primary and secondary

An **authoritative server** holds a zone's records and gives definitive answers for it. A zone is never kept on only one machine, because if that machine failed, every name in the zone would vanish. Normally there is a **primary** server holding the editable master copy, and one or more **secondary** servers holding read-only copies. When administrators change a record, they edit it on the primary. The secondaries then fetch the update through a **zone transfer**.

The **SOA** record makes this work. It contains a **serial number**, which administrators or software increase with every change. Secondaries ask the primary for the SOA at regular intervals, which the SOA itself specifies, and a primary can also notify them immediately after a change. If the primary's serial is higher than the secondary's, the secondary pulls the new data. A full copy is called an AXFR and an incremental update an IXFR. A full copy always travels over TCP port 53, and an incremental update may start over UDP but falls back to TCP when it does not fit in one packet. Because secondaries only ever copy, editing one is pointless: the next transfer overwrites the change.

### Forward and reverse zones

A **forward lookup zone** holds names that map to addresses: the A, AAAA, CNAME and MX records from lesson 2. Almost every zone you create is of this kind, and it is the one users depend on every day. A **reverse lookup zone** holds the PTR records for an address range. A reverse zone must be created on purpose, because nothing creates it for you, and when it is missing, reverse lookups for your addresses fail. For the network `10.0.0.0/24` the zone is called `0.0.10.in-addr.arpa`.

### DNS on a Windows network

In a Windows domain, DNS is not an optional extra. The organisation's Active Directory domain, for example `corp.example.com`, is also a DNS zone. Domain controllers normally run the **DNS Server** role and store that zone. When a computer starts up or a user logs in, it does not look up a fixed address; it asks DNS for **SRV records** such as `_ldap._tcp.dc._msdcs.corp.example.com`, which list the domain controllers that offer a service. If those records cannot be found, logins fail, group policy does not apply and the domain appears to be down even though every cable and switch is fine.

That is why the DNS server settings of domain-joined computers must point at the company's own DNS servers, which know the internal zone. If you configure them to use a public server such as `8.8.8.8`, the public server has never heard of `corp.example.com` and will answer "does not exist". Staff then complain that they cannot sign in, and the fault looks like an Active Directory problem.

### Split DNS

Sometimes the same name should give different answers depending on who asks. Staff inside the office should reach `portal.example.com` at its private address `10.0.0.30`, while outside customers should reach the public address `203.0.113.40`. This is **split DNS**, also called split-horizon: the company runs an internal zone and a public zone for the same name, and each set of clients is directed to the matching servers. It keeps internal traffic internal, and it avoids a common failure where inside users cannot reach their own public address from within the network.

### In practice

- Find out who is authoritative for a domain, which is the first thing to check when a record seems wrong:

```powershell
Resolve-DnsName example.com -Type NS
```

- On a Windows Server with the DNS role, list the zones and the records in one, then add a record for a new file server:

```powershell
Get-DnsServerZone
Get-DnsServerResourceRecord -ZoneName "corp.example.com"
Add-DnsServerResourceRecordA -ZoneName "corp.example.com" -Name "files01" -IPv4Address "10.0.0.20"
```

`-Name` is the host part only, so the result is `files01.corp.example.com`.

- View the zone's SOA to see its serial number and timers:

```powershell
Resolve-DnsName corp.example.com -Type SOA
```

### Common mistakes

- Editing a secondary server's copy. Changes belong on the primary and flow outward.
- Pointing domain-joined computers at a public DNS server, so they cannot find the domain controller.
- Forgetting the reverse zone, then having no PTR records for your own servers.
- Running a zone on a single server, so an outage removes every name in it.

### Key ideas

- A zone is the part of the namespace one set of servers manages; delegation hands a subdomain to other servers using NS records.
- Primary servers hold the editable copy; secondaries copy it by zone transfer, triggered by the SOA serial number.
- Forward zones map names to addresses; reverse zones map addresses to names.
- Active Directory depends on DNS: clients find domain controllers through SRV records in the internal zone.

### Key terms

- **Zone**: a part of the DNS namespace managed as one unit.
- **Delegation**: handing a subdomain's management to other name servers.
- **Primary server**: the server holding the editable copy of a zone.
- **Secondary server**: a server holding a read-only copy that it fetches from the primary.
- **Zone transfer**: copying a zone from a primary to a secondary server.
- **Split DNS**: giving internal and external clients different answers for the same name.

## Lesson 4: Recursion, forwarding and caching

DNS would be unusably slow if every lookup began at the root, and the root servers could never cope with the traffic. Two ideas fix this: resolvers do the hard work on behalf of clients, and everything they learn is remembered for a while. Understanding both explains why a fixed record can still look broken, why one person sees a site while a colleague does not, and why a planned change needs preparation.

### Recursive and iterative queries

There are two ways to ask a DNS server a question. In a **recursive query**, the client says "give me the final answer or an error; I do not want to do the searching". Your computer sends recursive queries to its resolver. In an **iterative query**, the server may answer with whatever it knows, including a referral that says "I do not know, but ask these servers". Resolvers use iterative queries when they walk the hierarchy, as the root and `com` steps in lesson 1 showed. The division of labour is deliberate: clients stay simple, while resolvers, which can cache results for many users, carry the effort.

Authoritative servers on the public internet generally refuse to do recursion for strangers. Only resolvers are meant to accept recursive queries, and only from the clients they serve. A resolver open to the whole internet can be abused to amplify attacks against other people, so recursion should be restricted to your own networks.

### Forwarders

A resolver does not have to walk the hierarchy itself. A **forwarder** is another resolver that it hands unanswered queries to. A common design: the company's Windows DNS server is authoritative for `corp.example.com`, and for every other name it forwards the query to the internet provider's resolver or to a public one. The company server gets the benefit of that resolver's large cache, and it needs nothing more than a configured address. Without a forwarder, a Windows DNS server falls back to its **root hints**, a built-in list of root servers, and does the full walk.

### Caching and TTL

Every answer carries a **TTL**, the number of seconds it may be reused. When a resolver receives `www.example.com A 203.0.113.10` with a TTL of 3600, it keeps the answer for an hour and replies from memory to everyone who asks. The time left counts down. If you repeat a lookup against the same resolver, the TTL you see is smaller each time. When it reaches zero, the entry is thrown away and the next query goes out to the network again.

Resolvers also remember failure. If a name does not exist, the response code is **NXDOMAIN**, and the resolver stores that result too, a practice called **negative caching**. The length is taken from the zone's SOA record. This matters when you create a record that did not exist a minute ago: a resolver that has just been told "no such name" may keep saying so for a while.

Clients cache as well, in the operating system and often inside applications such as web browsers. So between a name server and a user there can be several layers of memory, each with its own timer.

### Choosing a TTL

TTL is a trade-off. A short TTL, say 300 seconds, means a change reaches users within minutes, but resolvers must ask again more often, which adds load and a little delay. A long TTL, say 86400 (one day), reduces traffic but means that once you publish a mistake, or need to move a server, some users will see the old answer for up to a day. A planned migration therefore starts early. Suppose you will move `www.example.com` to a new address on Saturday. On Thursday you lower its TTL from 86400 to 300. Within one day all the old long-lived entries have expired. On Saturday you change the address, and almost everyone follows within five minutes. Afterwards you set the TTL back to its normal value.

Lowering the TTL only helps once the old TTL has run out, which is why you do it a full old-TTL period in advance, not an hour before.

### Round robin

If a name has several A records, for example three web servers, the server returns all of them and rotates their order. Clients usually try the first. This **round robin** spreads load roughly evenly with no extra equipment. It is not a health check: if one server is down, DNS still gives out its address, and a share of clients will fail until the record is removed. Because the answers are also cached, removing the record helps only gradually, as old copies expire. Products that need real failover use a load balancer or a DNS service that checks server health.

### Why "it works for me but not for them"

A typical case: you fix an A record at 10:00. At 10:05 your own test succeeds but a colleague on another site still gets the old address. They are using a different resolver that cached the old answer at 09:30 with a one-hour TTL, so it will not ask again until 10:30. Nothing is wrong with the zone. The correct response is to confirm the authoritative answer, tell the user how long to wait, and flush the caches you control.

### In practice

- Read the TTL in a lookup, then repeat it and watch it fall:

```powershell
Resolve-DnsName www.example.com
Resolve-DnsName www.example.com
```

The `TTL` column of the second result is lower than the first if the same cache answered both.

- Configure and check forwarders on a Windows DNS server:

```powershell
Set-DnsServerForwarder -IPAddress 1.1.1.1, 8.8.8.8
Get-DnsServerForwarder
```

`Set-DnsServerForwarder` replaces the current list of forwarders with the addresses you give.

- After fixing a record, clear caches from the client outwards:

```powershell
Clear-DnsClientCache
Clear-DnsServerCache
```

The first runs on the client (the same as `ipconfig /flushdns`) and the second on a Windows DNS server. It asks for confirmation before it clears the server cache.

### Common mistakes

- Fixing a record and testing from a machine that still holds the old cached answer.
- Setting a very long TTL on a record you expect to change.
- Lowering the TTL only minutes before a migration, which changes nothing for entries already cached.
- Listing a forwarder that is unreachable, so every external lookup waits for a timeout before failing.
- Treating round robin as high availability.

### Key ideas

- Clients send recursive queries; resolvers send iterative ones while walking the hierarchy.
- A forwarder passes queries a server cannot answer to another resolver.
- Answers and failures (NXDOMAIN) are cached for a TTL; clients, resolvers and applications each cache.
- Lower the TTL one full old-TTL period before a planned change.

### Key terms

- **Recursive query**: a request for a complete answer.
- **Iterative query**: a request where a referral is an acceptable reply.
- **Forwarder**: a server that passes unresolved queries to another resolver.
- **Cache**: stored answers reused until their TTL ends.
- **Negative caching**: remembering that a name does not exist.
- **NXDOMAIN**: the response meaning the name does not exist.
- **Round robin**: rotating the order of several records to spread clients.

## Lesson 5: Troubleshoot DNS with nslookup and dig

When a user says "the website won't load", DNS is one of five or six possible causes. The skill is not memorising commands, it is asking the right server the right question and comparing answers until the fault shows itself. This lesson gives you a method, shows the tools, and teaches you to read what they report.

### Separate the layers first

A page can fail to load because the network is down, the name will not resolve, the server is unreachable or the application is broken. Before touching DNS tools, test the lower layers, because every DNS query depends on them. Can the client reach a resolver by IP address at all? Does the resolver answer? Is the answer correct? Is the application really using the name you are testing? Working in that order stops you spending an hour on DNS when a cable is unplugged. It also gives you a clear statement for the ticket afterwards: not "DNS seems slow", but "the client reaches its resolver, the resolver returns NXDOMAIN for the name, and the authoritative server has no such record".

### The tools

**nslookup** is built into Windows and is available on Linux and macOS. It asks a DNS server a question and prints the reply. **dig** is the standard tool on Linux and macOS, and gives more detail, including the exact sections of the reply. **Resolve-DnsName** is the PowerShell equivalent on Windows. All of them let you name a specific server to ask, and that option is the most useful thing about them: when you ask a particular server directly, you learn whether the problem is the server or the data.

Here is a basic lookup and its typical output:

```
C:\> nslookup www.example.com
Server:   dns1.corp.example.com
Address:  10.0.0.2

Non-authoritative answer:
Name:     www.example.com
Address:  203.0.113.10
```

The top lines say which server answered, which tells you immediately whether the machine uses the resolver you expect. "Non-authoritative answer" is not an error. It means the answer came from a resolver's cache rather than straight from the zone's own server, which is normal.

### Reading response codes

Every DNS reply carries a status. Three matter in daily work. **NOERROR** means the query worked, though the answer section can still be empty if the name exists but has no record of the type you asked for. **NXDOMAIN** means the name does not exist: check for a typo or a missing record. **SERVFAIL** means the server tried and could not get an answer, often because an upstream server is down, a delegation is broken or the zone is damaged. `dig` shows the status in its header line as `status: NOERROR`, `NXDOMAIN` or `SERVFAIL`.

### A method that works

The aim of the method is to narrow the fault to one place: the client, the resolver, the data or the network between them. Start with connectivity, because a client that cannot reach its resolver will show the same symptom as a missing record. A quick `ping 8.8.8.8` tells you whether packets leave the building at all. If it fails, stop: this is not DNS. (Some networks block ping, in which case use any other service you know is reachable by address.)

Next, resolve the name with default settings by running `nslookup www.example.com`, and write down which server answered and what it said. Then ask a different resolver with `nslookup www.example.com 8.8.8.8`. If the second works while the first fails, the first server is at fault, perhaps because its forwarder is broken or its cache holds a bad answer. If both fail the same way, the data itself is probably wrong, and you can move on to the zone.

To check the data, find the authoritative servers with `Resolve-DnsName example.com -Type NS` and query one of them directly. If the answer is right there but wrong from your resolver, nothing is broken: you are waiting for caches to expire, and the TTL tells you how long. If it is wrong on the authoritative server too, the record needs correcting. Last, check the client itself: the hosts file for an old entry, and the adapter's DNS server list for a typo, a leftover static setting or a missing address.

### Tracing the whole path with dig

`dig` offers one feature worth knowing especially. Running `dig +trace www.example.com` makes it do what a resolver does: it starts at the root and follows each referral down, printing every step. If the lookup breaks, you can see which level failed: the root, the TLD or the domain's own servers. It is the quickest way to find a broken delegation, such as NS records that point to a server that no longer exists. The output is long, so read it from the top and look for the first step that returns nothing or an error: that is the level where DNS stops working. Because it follows the referrals itself instead of asking your resolver for the final answer, it does not depend on a cached answer for the name, which makes it a good way to see the truth when a cached answer is confusing you.

### In practice

- Lookups with `nslookup`, including a record type, a chosen server and a reverse lookup:

```cmd
nslookup www.example.com
nslookup www.example.com 8.8.8.8
nslookup -type=MX example.com
nslookup 203.0.113.10
```

Giving an address instead of a name makes `nslookup` do a reverse lookup automatically.

- The same questions with `dig`:

```bash
dig www.example.com
dig @8.8.8.8 www.example.com
dig example.com MX +short
dig -x 203.0.113.10
dig +trace www.example.com
```

`@8.8.8.8` picks the server, `+short` prints only the answer, `-x` performs a reverse lookup and `+trace` follows the delegation from the root.

- A scenario: staff cannot reach `portal.example.com`, but it works from home. `nslookup portal.example.com` on an office PC returns `NXDOMAIN` from the internal DNS server, while `nslookup portal.example.com 8.8.8.8` returns the public address. The data exists publicly, so the internal server has either a stale cached failure or an internal zone missing the record. Adding the record to the internal zone, or clearing the server cache with `Clear-DnsServerCache`, fixes it.

### Common mistakes

- Trusting the first answer. Test against two resolvers before deciding.
- Reading "Non-authoritative answer" as a failure. It only describes where the answer came from.
- Testing with `ping` and assuming it shows DNS behaviour. Use `nslookup`, `dig` or `Resolve-DnsName` to see the DNS part on its own.
- Forgetting IPv6: a computer can receive a AAAA record, prefer it, and then fail because IPv6 is not working on that network, while IPv4 would have worked.

### Key ideas

- Test lower layers first, then compare answers from different servers.
- `nslookup`, `dig` and `Resolve-DnsName` each let you ask a chosen server about a chosen record type.
- NOERROR, NXDOMAIN and SERVFAIL tell you whether the server answered, the name is missing, or the lookup broke.
- `dig +trace` shows where the delegation chain fails.

### Key terms

- **nslookup**: a simple DNS query tool on Windows, Linux and macOS.
- **dig**: a detailed DNS query tool, standard on Linux and macOS.
- **NOERROR**: the response code meaning the query succeeded.
- **SERVFAIL**: the server failed to produce an answer.
- **Non-authoritative answer**: an answer served from a cache.
