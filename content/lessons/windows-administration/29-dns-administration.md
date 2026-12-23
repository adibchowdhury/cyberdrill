# Module 29: DNS Administration

## Lesson 1: Zones

Imagine a new employee at Harborline sits down, signs in to their laptop and opens a shared folder called `\\HQ-APP01\Finance`. Nothing on the network understands names. Computers find each other by IP address, so something must turn `HQ-APP01` into `10.20.30.15` before a single byte of the file request can be sent. That something is the **Domain Name System (DNS)**, and on a Windows network it matters even more, because Active Directory depends on it. Domain controllers advertise themselves in DNS, and every domain-joined computer uses DNS to find them before it can sign in. If DNS is wrong, sign-in, Group Policy and file shares all fail in confusing ways. This lesson explains what a zone is, the kinds of zone Windows offers, and why Active Directory-integrated zones are the normal choice on a domain.

### How names are divided into zones

DNS names are arranged as a tree. At the top is the root, below it come names such as `com` or `local`, below those names such as `harborline.local`, and below those the individual computers, such as `hq-app01.harborline.local`. No single server holds the whole tree. Instead, the tree is split into pieces, and one server is made responsible for each piece. A **zone** is one such piece: the part of the DNS namespace that a server holds the records for and is **authoritative** for, meaning that its answers about that part are the final word, not a guess copied from somewhere else.

For Harborline, one zone named `harborline.local` holds the records for every name in that domain. A zone is also the unit you manage. You create zones, set their options, and add and remove the records inside them. The service that hosts zones on Windows Server is the **DNS Server role**. It is installed like any other role, and it is usually installed automatically when you add Active Directory Domain Services and promote a server to a domain controller.

### Forward and reverse zones

There are two directions of lookup. A **forward lookup zone** maps names to IP addresses, which is the everyday question "what is the address of HQ-APP01?". A **reverse lookup zone** maps addresses back to names, which answers "which machine is 10.20.30.15?". Forward zones are essential, since nothing works without them. Reverse zones are used by logs and security tools, and lesson 4 covers them. A server can host both kinds side by side, and a typical domain controller has one forward zone for each domain it serves and one reverse zone for each network it manages.

### Primary, secondary and stub zones

Each zone has a **type**, which says whether the copy on this server can be edited and where it comes from.

| Zone type | What it holds | Can you edit it? |
| --- | --- | --- |
| Primary | The full set of records | Yes |
| Secondary | A read-only copy of a zone from another server | No |
| Stub | Only the records that identify the zone's name servers | No |

A **primary zone** is the master copy, and changes are made there. A **secondary zone** is a copy transferred from another server, which spreads the work of answering and keeps the zone available if the primary is down. Copying a zone this way is called a **zone transfer**. A **stub zone** holds only the zone's SOA and NS records plus the addresses of its name servers, enough to find the zone's real servers without keeping all the data.

### Active Directory-integrated zones

On a domain, you normally avoid the classic arrangement of one primary and several read-only secondaries. A zone can instead be **Active Directory-integrated**, which means it is stored in the Active Directory database rather than in a file. The zone then replicates to other domain controllers the same way users and groups do. Three advantages follow. Every domain controller that runs DNS holds a writable copy and can accept changes, so there is no single primary to lose. The zone needs no separate transfer setup, because Active Directory replication carries it. And only an AD-integrated zone supports **secure dynamic updates**, which lesson 5 explains. A **file-based** zone, by contrast, lives in a `.dns` text file in `C:\Windows\System32\dns`.

When you make a zone AD-integrated you choose its **replication scope**, which says which domain controllers receive it: all DNS servers in the domain, all DNS servers in the whole forest, or a custom set. For a single-domain company like Harborline, "all DNS servers in this domain" is the usual choice.

### What every zone contains

Two kinds of record describe the zone itself. The **SOA (start of authority)** record names the primary server for the zone, the contact for it, and timers that other servers use to decide when to re-check for changes. **NS (name server)** records list the servers that are responsible for answering for the zone. Beside them sit the records for the hosts, covered in lesson 2.

On a domain controller's zone you will also see folders named `_msdcs`, `_sites`, `_tcp` and `_udp`. They hold service records that let clients locate domain controllers, so they must never be deleted by hand. A zone that is missing them means the controllers have not registered, and clients will not be able to find the domain.

### Why clients must use internal DNS

A domain-joined computer must be pointed at DNS servers that host the domain's zone, normally your own domain controllers. A public DNS server, such as one your ISP runs, knows nothing about `harborline.local`, so asking it for a domain controller returns "name does not exist" and sign-in fails. Public names are not a problem, because your internal servers pass outside questions on to the internet, as lesson 3 explains. The same rule applies to servers: a domain controller that runs DNS should list itself or another internal DNS server as its resolver, so that it can find its own zone even when the rest of the network is down. When you build a new domain controller, check its network settings before you promote it.

### In practice

- Install the role and its management tools:

```powershell
Install-WindowsFeature DNS -IncludeManagementTools
```

- Open **DNS Manager** (`dnsmgmt.msc`) from Server Manager's Tools menu. Expand the server, then **Forward Lookup Zones**.
- List and create zones from PowerShell. `-ReplicationScope "Domain"` makes the new zone AD-integrated for the domain:

```powershell
Get-DnsServerZone
Add-DnsServerPrimaryZone -Name "harborline.local" -ReplicationScope "Domain"
```

- Check that a domain controller has registered its records. Under the zone, look for the `_msdcs`, `_sites`, `_tcp` and `_udp` folders.

### Common mistakes

- Pointing domain-joined computers at a public DNS server such as an ISP address. They cannot find the domain controllers there. Point them at your internal DNS servers.
- Creating a file-based zone when an AD-integrated one was needed, then wondering why secure dynamic updates is not available.
- Deleting the `_msdcs` or `_tcp` folders. These hold the service records AD needs.
- Leaving a single DNS server. If it goes down, everything that depends on names goes with it.

### Key ideas

- A zone is the part of the DNS namespace that a server is authoritative for, and it is the unit you manage.
- Forward zones map names to addresses and reverse zones map addresses to names.
- Primary zones are editable, secondary zones are read-only copies and stub zones hold only name server information.
- AD-integrated zones are stored in and replicated by Active Directory, can be written on every DNS domain controller, and support secure dynamic updates.
- Domain computers must use your internal DNS servers.

### Key terms

- **Zone**: the part of the DNS namespace one server is authoritative for.
- **Primary, secondary and stub zones**: editable copy, read-only copy and name-server-only copy.
- **AD-integrated zone**: a zone stored in and replicated by Active Directory.
- **SOA and NS records**: the zone's start of authority and the servers that answer for it.
- **Authoritative**: holding the original records for a zone, so its answers are final.

## Lesson 2: Record types

A zone is a collection of **resource records**, and each record answers one kind of question. A name for an address, a name for another name, a server for mail. When name resolution breaks, the usual repair is to find the one wrong record and correct it. In this lesson you will learn what each common record type is for, how long other computers remember them, and how to add, remove and check them. The Harborline ticket supplies the example: the intranet should be reachable as `intranet.harborline.local`, but the server's record still shows an old address.

### What a record contains

Every record has a **name**, a **type**, a **time to live (TTL)** and **data**. The name is the thing being asked about, such as `HQ-APP01`. The type says what kind of answer it is. The data is the answer itself. Records are stored in a zone, and a lookup asks for a name and a type together: "give me the A record for HQ-APP01.harborline.local". The TTL is set per record, so one zone can mix short-lived records for things that move often with long-lived ones for things that rarely change. A name can also have several records of the same type, which is how one name can point to more than one server.

### Address records: A and AAAA

An **A record** maps a name to an IPv4 address, for example `HQ-APP01` to `10.20.30.15`. An **AAAA record** does the same for an IPv6 address. These are the records that most lookups end at, because in the end a client needs an address to connect to. A computer that has both an IPv4 and an IPv6 address has one record of each kind under the same name, and the client picks whichever address it can use. On a network that does not use IPv6 you will meet only A records, and nothing is missing. Most of the records in a domain's zone are A records that computers created themselves, as lesson 5 explains.

### Aliases: CNAME

A **CNAME** record, short for canonical name, is an alias. It says that one name is another name: `intranet` is really `HQ-APP01`. The target must be a name and never an IP address. The advantage is that the address lives in only one place. If the server's address changes, you update the one A record, and every alias follows. Several names can be pointed at one server this way, such as `intranet`, `files` and `wiki`. Two rules limit CNAMEs. A name that has a CNAME cannot also have other records, such as an A record, and a CNAME cannot sit at the top of a zone, where the SOA and NS records must live.

### Mail, text and service records

An **MX** record names the mail server for a domain, together with a priority number, and mail systems try the lowest number first. A **TXT** record holds free text, and is used by email systems to publish anti-spoofing rules and by services that want you to prove you control a domain. An **SRV** record names a server and a port for a particular service, for example the domain controller that handles sign-in. Active Directory depends on SRV records heavily. The names `_ldap._tcp` and `_kerberos._tcp` are what clients ask for when they look for a directory server and a sign-in server. This is why a domain controller that has not registered its SRV records cannot be found.

Follow the diagram below, which shows a client asking DNS for the SRV records to find a domain controller, and what it does with the answer.

{{visual:dc-locator-srv}}

A **PTR** record belongs to reverse zones and maps an address back to a name, as lesson 4 explains.

### Time to live and caching

The TTL says how long another server or a client may remember the answer before asking again. Caching makes DNS fast, because most questions are answered from memory without reaching your server. The cost is that a change is not seen everywhere at once. If a record had a TTL of one hour and you change it, some computers will keep the old answer for up to an hour. Before a planned change, such as moving a service to a new server, lower the TTL a day ahead, make the change, and then raise it again afterwards.

### Stale records

A **stale record** is one that no longer matches reality. A server was rebuilt with a new address, but the old A record stayed, or the new address was added beside the old one. DNS answers a question with every record that matches, so a name with two A records returns both addresses, and some users reach the old server and some reach the new one. That is why "it works for me but not for her" is such a typical sign of a stale record. When you fix a name, remove the wrong record as well as adding the right one.

### In practice

- View the records in a zone:

```powershell
Get-DnsServerResourceRecord -ZoneName "harborline.local"
```

- Add an A record and an alias. The trailing dot after the target name marks it as a full name; without it, the zone name may be added again:

```powershell
Add-DnsServerResourceRecordA -ZoneName "harborline.local" -Name "HQ-APP01" -IPv4Address "10.20.30.15"
Add-DnsServerResourceRecordCName -ZoneName "harborline.local" -Name "intranet" -HostNameAlias "HQ-APP01.harborline.local."
```

- Remove the wrong record, then add the right one. Name the old address with `-RecordData`. Without it, the cmdlet deletes every A record with that name, including the correct one:

```powershell
Remove-DnsServerResourceRecord -ZoneName "harborline.local" -Name "HQ-APP01" -RRType "A" -RecordData "10.20.30.99" -Force
```

- In DNS Manager, right-click a zone and choose **New Host (A or AAAA)** or **New Alias (CNAME)**. Tick **Create associated pointer (PTR) record** to fill the reverse zone at the same time.
- Confirm the answer with `nslookup HQ-APP01.harborline.local`. A client that cached the old answer may need `ipconfig /flushdns`.

### Common mistakes

- Adding a second A record with the new address and leaving the old one. DNS then returns both, and some users still reach the old server.
- Pointing a CNAME at an IP address. A CNAME target must be a name.
- Forgetting the trailing dot on a fully qualified name in PowerShell, so the name is treated as relative.
- Changing a record with a long TTL and expecting everyone to see it at once.
- Removing a record by name and type alone, which deletes every record with that name and type.

### Key ideas

- A zone is made of resource records, each with a name, type, TTL and data.
- A and AAAA map names to addresses, CNAME makes an alias for another name, MX names mail servers, TXT holds text, SRV locates services and PTR maps an address to a name.
- TTL controls how long answers are cached, so a change is not seen everywhere at once.
- A stale record gives wrong or mixed answers, so remove the wrong record when you add the right one.

### Key terms

- **Resource record**: one entry in a zone, such as A or CNAME.
- **CNAME**: an alias from one name to another name.
- **SRV record**: a record that locates a service and its port.
- **TTL**: how long a record may be cached.
- **Stale record**: a record that no longer matches reality.

## Lesson 3: Forwarders

Your DNS server is authoritative for `harborline.local`, so it can answer questions about HQ-APP01 straight from its zone. But staff also open `microsoft.com` and `www.example.com`, and your server holds no records for those. It needs a way to find the answer from servers that do. This lesson explains how a DNS server finds answers it does not own, what a forwarder is, when a conditional forwarder is the right tool, and how to set both up and test them.

### Where an answer comes from

When a client asks your DNS server a question, the server works through these places in order. First it checks the zones it hosts, because it is authoritative for those. Next it checks its **cache**, the answers it fetched earlier and still holds because their TTL has not run out. If neither has the answer, it must go and find it, which is called **recursion**: the server does all the work of finding a complete answer on behalf of the client, and the client receives only the final result.

There are two ways for the server to do that work. It can start at the top of the DNS tree with the **root hints**, a built-in list of the root servers, and ask its way down: roots point to the servers for `com`, those point to the servers for `example.com`, and so on until one gives the answer. Or it can pass the question to a **forwarder**.

### What a forwarder is

A **forwarder** is another DNS server that your server hands unanswerable questions to. It might be your ISP's resolver or a public resolver your organisation has approved. The forwarder does the walking, caches the result for everyone who asks it, and returns the answer to your server, which returns it to the client. Using one has benefits. It is quicker, because the forwarder's cache is shared and often already holds popular names. It needs only one outbound path, so you can allow DNS traffic out from one or two servers instead of from every computer. And it lets you choose the resolver, which means you can use a filtering service that blocks known bad sites.

You can list more than one forwarder. The server tries them in turn. By default, if none of the forwarders answers, a Windows DNS server falls back to root hints. The **Use root hints if no forwarders are available** option controls this, and turning it off means the server relies only on the forwarders. Root hints work, but they need outbound access to the root servers, and they are slower, so it is common to leave a fallback on. Be aware of what happens when it is off: if every forwarder is unreachable, the server does not try the root servers, and outside names stop resolving until a forwarder returns. The choice trades resilience against control over where your queries go, and your security policy decides which side wins. Whichever way you choose, test it by temporarily blocking the forwarder address and watching what the server does.

### Conditional forwarders

A **conditional forwarder** sends questions about one named domain to a specific server, whatever the general forwarders say. Suppose Harborline merges with a partner whose internal domain is `partner.example`. The ISP's resolver cannot answer for it, because that name only exists on the partner's own DNS servers. A conditional forwarder says: "for anything under `partner.example`, ask 192.0.2.10". The same tool is how you resolve names in another forest of your own organisation. The addresses used in this module's examples, such as `192.0.2.10` and `203.0.113.53`, come from ranges reserved for documentation, so replace them with real ones in your own work.

A conditional forwarder needs a network route and firewall rules that allow DNS traffic (port 53) to the other network. A correct entry that cannot reach its target still fails.

### Keep clients pointed at internal servers

The standard design is that clients ask only your internal DNS servers, and those servers forward outward. It keeps internal names private, because a public resolver is never asked about them, and it gives you one place to log and control what leaves. A common error is to give clients a public resolver as a "backup" second DNS server. Clients do not use the second server only when the first is down. They may switch to it whenever the first server is slow to answer, and when it is asked about `HQ-APP01` it answers "does not exist", so lookups fail unpredictably.

### In practice

- In DNS Manager, right-click the server, choose **Properties**, then the **Forwarders** tab, and add the addresses. Or use PowerShell. The addresses below are documentation examples:

```powershell
Set-DnsServerForwarder -IPAddress 203.0.113.53, 203.0.113.54
Get-DnsServerForwarder
```

- Add a conditional forwarder for a partner domain:

```powershell
Add-DnsServerConditionalForwarderZone -Name "partner.example" -MasterServers 192.0.2.10
```

- Test that outside names resolve through your server:

```powershell
Resolve-DnsName www.example.com -Server 10.20.30.10
```

### Common mistakes

- Setting a client's DNS to a public resolver as a "backup". It may answer for outside names but cannot answer for internal ones, so lookups fail at random.
- Listing a forwarder that is unreachable, and getting slow name resolution while the server waits for a timeout.
- Forgetting that a conditional forwarder needs a route and a firewall rule to reach the other network.
- Using forwarders to fix an internal name. Internal names belong in internal zones.

### Key ideas

- A DNS server answers from its own zones, then its cache, and otherwise resolves the name by recursion.
- A forwarder is a server that does that work on its behalf, which is quicker and needs fewer outbound paths.
- Root hints are the fallback when no forwarder answers.
- A conditional forwarder sends one domain's questions to one specific server.
- Clients should use only internal DNS servers, which forward outward.

### Key terms

- **Forwarder**: a DNS server that your server passes unknown queries to.
- **Conditional forwarder**: a forwarder used only for one named domain.
- **Root hints**: the list of root servers used when no forwarder answers.
- **Recursion**: the server doing the work of finding a full answer for a client.
- **Cache**: answers a DNS server or client keeps until their TTL runs out.

## Lesson 4: Reverse lookup zones

Most lookups go from a name to an address. Sometimes you need the opposite. A firewall log at Harborline shows repeated connection attempts from `10.20.30.15` and you want to know which machine that is. You could search through every record by hand, or you could ask DNS "what name belongs to this address?". A **reverse lookup zone** is what answers that question. This lesson explains how reverse zones are named, what they contain, who uses them, and how to create one for the Harborline network.

### The trick behind reverse lookups

DNS finds a name by working from the right-hand end of it to the left. That works for `hq-app01.harborline.local`, where the most general part, `local`, is on the right. An IP address is the other way round: in `10.20.30.15`, the most general part, the network, is on the left. To make addresses fit DNS's right-to-left tree, the octets are written backwards and attached to a special domain, `in-addr.arpa`, reserved for this purpose. The address `10.20.30.15` becomes the name `15.30.20.10.in-addr.arpa`.

Now the network and the host are in the right positions. A reverse zone is created for a network, and it contains one record per host. For the network `10.20.30.0/24`, the zone is named `30.20.10.in-addr.arpa`, and the host with address `.15` is the record named `15` inside it. The zone name is the network part reversed, and the host part is the name of the record.

### PTR records

The record that holds the answer is a **PTR (pointer)** record. The PTR record named `15` in the zone `30.20.10.in-addr.arpa` holds the data `HQ-APP01.harborline.local.`. When a program asks "who is 10.20.30.15?", the resolver forms the name `15.30.20.10.in-addr.arpa`, asks DNS for its PTR record, and receives `HQ-APP01.harborline.local`. IPv6 works the same way in principle, in a domain called `ip6.arpa`, but the address is written one hexadecimal digit at a time, which makes the names very long. You will rarely write one by hand, and the tools build them for you.

### Who uses reverse lookups

Reverse zones rarely matter to the person at the keyboard, which is why they get forgotten. They matter to tools. Logs and security systems use them to turn addresses into readable names. Network monitoring shows names instead of numbers. Some mail servers check that the address of a sending server has a name, and treat a missing one as a sign of spam. Some applications and Windows tools such as `nslookup` also use them, and `nslookup` prints a confusing "Can't find server name" line when the server's own address has no PTR record, which is a visible symptom of a missing reverse zone. Fixing it takes a minute, and it removes a confusing message from every nslookup you run afterwards.

### Where reverse zones fit in the network design

A reverse zone covers one network, and the simplest to manage is a `/24`, which is one whole octet, since the zone name lines up with the address exactly. Networks that are not a whole octet need extra work, because the zone names are written in a special way, and they are less common in a small domain. Harborline uses `10.20.30.0/24` for servers, so one reverse zone covers them.

Make the reverse zone AD-integrated and allow secure dynamic updates, as you do for the forward zone. Then computers can register their own PTR records, which lesson 5 explains.

### How PTR records get created

There are two ways. A client or server can register its own PTR record when it registers its name, if the reverse zone exists and accepts updates. Or you can create it yourself. In DNS Manager the **Create associated pointer (PTR) record** checkbox in the A-record dialog does it at the same moment. In PowerShell, `Add-DnsServerResourceRecordA` takes a `-CreatePtr` switch for the same purpose, and `Add-DnsServerResourceRecordPtr` creates a PTR on its own.

A caution about timing. If you create the reverse zone after the hosts have already registered, the zone starts empty. Hosts add their records the next time they register, which can be a restart, an address change or the next 24-hour refresh, or you can add the records by hand. Do not assume that creating the zone fills it.

### Keeping forward and reverse in step

The forward zone and the reverse zone are separate zones with separate records, and nothing forces them to agree. If a server is re-addressed and only the A record is updated, the old PTR record still claims the old address, and two names may claim one address. Update both when you change an address, and delete the old PTR record for an address that no longer belongs to the machine. A quick audit is to take a few servers and compare what the forward lookup returns with what the reverse lookup of that address returns. They should name each other. Where they do not, one of the records is stale, and some mail systems and security tools will notice the mismatch before your users do.

### In practice

- In DNS Manager choose **New Zone**, then **Reverse Lookup Zone**, enter the network ID `10.20.30`, and select secure dynamic updates. Or in PowerShell:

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

### Key ideas

- A reverse zone maps addresses to names, using the octets written backwards under `in-addr.arpa`.
- `10.20.30.0/24` becomes `30.20.10.in-addr.arpa`, and the host `.15` is the record named `15`.
- The record that holds the name is a PTR record.
- Logs, monitoring, mail servers and tools use reverse lookups, so a missing zone is easy to overlook.
- Forward and reverse zones are independent, so keep them in step when addresses change.

### Key terms

- **Reverse lookup zone**: a zone that maps addresses to names.
- **PTR record**: the record that holds the name for an address.
- **in-addr.arpa**: the special domain used for IPv4 reverse lookups.

## Lesson 5: Dynamic updates

At Harborline, laptops move between desks, servers are rebuilt and addresses are handed out by DHCP and change over time. If an administrator had to edit DNS by hand for every change, the records would always be out of date and the help desk would spend its day fixing them. **Dynamic updates** solve this by letting each computer register and update its own records. This lesson explains how that works, why the security setting matters, and how scavenging cleans up the old records that this convenience leaves behind.

### How a computer registers itself

When a Windows computer starts, when its address changes, and about every 24 hours after that, it sends its name and address to its DNS server. The server writes or changes the computer's A record (and its PTR record, if there is a reverse zone), and from then on other computers can find it by name. Domain controllers do the same for their service records. You can trigger the process on a computer by hand with `ipconfig /registerdns`.

Servers that get their addresses from DHCP can have the DHCP server register the records on their behalf instead. That arrangement is covered in the module on DHCP.

### Three settings, and why only one is safe

Each zone has a dynamic update setting with three choices. **None** means nobody may update the zone dynamically, and every record is created by hand. **Nonsecure and secure** means any client may register or change any record without proving who it is. **Secure only** means that only authenticated clients, that is domain-joined computers that can prove their identity, may do so.

The middle setting is a risk. Imagine a visitor plugs an unmanaged laptop into the network, names it `HQ-APP01` and registers that name. If updates are nonsecure, DNS accepts the new record and the intranet's name now points at the visitor's laptop. With **Secure only**, the record created by the real HQ-APP01 is owned by that computer's account, and only the owner can change it. The rogue laptop's update is refused. This ownership is why secure updates stop one machine from taking another's name. Choose **Secure only** whenever you can. If a device that cannot join the domain, such as a printer or a network appliance, has to register itself, give it a static record instead of weakening the whole zone.

Secure updates are available only for **AD-integrated zones**, because the check uses the identity in Active Directory. A file-based zone can offer only none or nonsecure. If you cannot find the Secure option, check the zone type first.

### Why records go stale

Self-registration adds records, but nothing removes them. A laptop that was retired, a virtual machine that was deleted or a computer whose address changed because it was off the network can leave its old record behind. These stale records cause wrong answers, as lesson 2 showed, and the zone grows with entries for machines that no longer exist. The problem gets worse with DHCP, where an address given to one laptop this month may be given to another laptop next month. If the first laptop's record stays, two names point at the same address, and a lookup of either may reach the wrong machine. Reverse records suffer in the same way, because a PTR record names the previous holder of the address.

### Scavenging

**Scavenging** removes stale dynamic records automatically. It uses two timers, which together decide when a record has gone unrefreshed for long enough. After a record is created or refreshed, it enters the **no-refresh interval**, 7 days by default, during which the record's timestamp is not updated, to avoid needless replication. After that comes the **refresh interval**, also 7 days by default, in which a client may refresh the timestamp. If the record is still not refreshed when both intervals have passed, it becomes eligible for removal at the next scavenging cycle.

Scavenging is **off by default**, and it has two switches: aging must be enabled on the zone, and scavenging must be enabled on at least one server. Only dynamic records age. Records you created by hand are **static**, and scavenging never removes them unless you change them to dynamic. Be cautious with the intervals. Too short, and a valid record of a laptop on holiday is deleted before it returns. The defaults are a safe starting point.

### In practice

- Set a zone to accept secure updates only:

```powershell
Set-DnsServerPrimaryZone -Name "harborline.local" -DynamicUpdate Secure
```

- In DNS Manager, open the zone's **Properties**, find the **Dynamic updates** drop-down on the General tab, and look at **Aging** for scavenging.
- Make a client register again:

```cmd
ipconfig /registerdns
```

- Enable aging on a zone and scavenging on a server, with a weekly cycle:

```powershell
Set-DnsServerZoneAging -Name "harborline.local" -Aging $true
Set-DnsServerScavenging -ScavengingState $true -ScavengingInterval 7.00:00:00
```

### Common mistakes

- Allowing nonsecure updates because secure updates "did not work". The usual cause is a non-domain-joined device or a file-based zone, not a reason to weaken security.
- Never turning on scavenging, so old records pile up and cause wrong answers.
- Turning on scavenging without understanding it, and then losing records that were still in use.
- Expecting a static record to age out.

### Key ideas

- Computers register their own A and PTR records at startup, when their address changes, and about every 24 hours.
- Secure only updates accept changes from authenticated domain members, and the record's owner is the computer that created it.
- Secure updates need an AD-integrated zone.
- Scavenging removes stale dynamic records using the no-refresh and refresh intervals, both 7 days by default, and it is off until you enable it on the zone and on a server.
- Static records are never scavenged.

### Key terms

- **Dynamic update**: a client registering its own DNS records.
- **Secure dynamic update**: an update that must be authenticated, so only the record's owner can change it.
- **Scavenging**: automatically deleting stale dynamic records.
- **No-refresh and refresh intervals**: the two timers that decide when a dynamic record is stale.

## Lesson 6: Troubleshoot DNS

When a user says "the network is down", the cause is very often DNS, because a failure to turn a name into an address looks like a failure of everything. The skill is to test in a fixed order, so that each test rules out a whole group of causes. In this lesson you will follow one ticket from the Harborline project: users can reach websites but not `intranet.harborline.local`, and some servers resolve to old addresses. By the end you will be able to separate DNS from connectivity, find which side of the conversation is at fault, and prove your fix worked.

### Step one: is it DNS at all?

Names and addresses are separate things, so test them separately. Suppose the intranet server is at `10.20.30.15`. Run `ping 10.20.30.15`. If that works but `ping HQ-APP01` fails, the network is fine and the name lookup is failing, so it is a DNS problem. If the address also fails, you have a connectivity problem, and DNS is not the place to look. This first test takes ten seconds and saves a long search in the wrong place. Use the address of a machine you know is up, taken from your records and not from a name, so that no lookup is involved at all.

### Step two: which names fail?

The pattern of failures points at the cause. If only outside names fail, such as websites, suspect forwarders or the server's internet access. If only internal names fail while outside names work, suspect the zone, the records, or the client's DNS setting. If just one name fails, the cause is almost certainly one record. In the Harborline ticket, outside sites work and one internal name fails, so the likely cause is a missing or wrong record, not the server. The other useful question is when it last worked and what changed since. A server that was re-addressed, a zone that was edited or a DNS server that was replaced explains most sudden failures, and the change log will often name the culprit before you run a single command.

### Step three: check the client

Before touching the server, look at the client, because a wrong setting there causes a large share of problems. `ipconfig /all` shows which DNS servers the computer is using. They must be your internal servers. A computer with a public resolver, or a leftover address from an old network, cannot see your internal zones.

The client also keeps a **cache** of answers it received earlier. After you fix a record, the client may keep returning the old answer until the TTL runs out. `ipconfig /flushdns` clears the cache in Command Prompt, and `Clear-DnsClientCache` does the same in PowerShell. Forgetting this step leads people to believe a good fix has failed.

### Step four: ask the server directly

`nslookup` and `Resolve-DnsName` send a question to DNS and show the answer. The valuable trick is naming the server in the command, as in `nslookup HQ-APP01.harborline.local 10.20.30.10`. If the named server gives the right answer but the client's lookup is wrong, the client is asking a different server or using a stale cache. If the server itself gives a wrong answer, the problem is in the zone.

Read the first lines of the `nslookup` output, which say which server answered. A wrong server there is often the whole story. If nslookup reports "Can't find server name for address", the DNS server's own address has no PTR record, which affects the display and not the answer. For a record other than A, use `-type`, as in `nslookup -type=SRV _ldap._tcp.dc._msdcs.harborline.local`, which asks for the records that let clients find domain controllers.

### Step five: check the server and zone

If the server's answer is wrong or missing, check, in order: the **DNS Server** service is running (`Get-Service DNS`); the zone exists and is loaded; the record is present and correct, including no stale duplicate; and the zone's NS records point at working servers. The server also has a cache of outside answers, which `Clear-DnsServerCache` empties. The server's logs help: the **DNS Server** event log records errors such as a zone that failed to load, and on a domain controller `dcdiag /test:dns` runs a set of DNS health checks.

### Step six: outside names and reverse lookups

If the failure is only for outside names, test the forwarders from lesson 3: `Get-DnsServerForwarder` lists them, and `Resolve-DnsName www.example.com -Server 10.20.30.10` shows whether the server can resolve outside names. A forwarder that is unreachable gives slow, then failed, lookups. If the complaint is that a log shows an address with no name, check the reverse zone and PTR records from lesson 4. For the Harborline ticket, the finish is to ask for `intranet.harborline.local` from a client and from the server, confirm that both return the address of HQ-APP01, and look up that address in reverse to confirm the PTR record names the same machine. Evidence of that kind belongs in the ticket when you close it.

### Change one thing at a time

The commonest troubleshooting mistake is changing several things at once, so that when it starts working you do not know why. Make one change, test, and record the result. It also keeps you honest about the client cache: if you flush the cache and the old answer returns, the server still holds it. Write each step and its result in the ticket as you go. If the first fix fails, the notes show what has already been ruled out, and a colleague who picks up the ticket does not repeat your tests.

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

### Key ideas

- First separate name resolution from connectivity by testing the address and the name.
- The pattern of which names fail points to forwarders, zones or one record.
- Check the client's DNS servers and cache before changing the server.
- Ask a named server with `nslookup` or `Resolve-DnsName` to learn whether the client or the server is wrong.
- Change one thing at a time, and verify with a fresh query.

### Key terms

- **nslookup**: a command-line tool that asks DNS servers a question.
- **Resolve-DnsName**: the PowerShell equivalent, with more detail.
- **Client cache**: answers kept on the computer, cleared with `ipconfig /flushdns`.
- **dcdiag**: a domain controller diagnostic tool, including DNS tests.

## Lesson 7: DNS security and split-brain DNS

Everything on a network trusts DNS. A user who types `intranet.harborline.local` does not check the address they are sent to, and neither does the program that connects. So a wrong or forged DNS answer sends people to the wrong place with no warning, and an attacker who can change DNS records can redirect sign-ins, mail and downloads. DNS is also often the one service that has to face the internet. This lesson teaches how to harden a Windows DNS server against the most common abuses so that you can spot the weak settings, and then explains split-brain DNS, the arrangement that lets one domain name give different answers inside and outside the company.

### Control who can change records

The first line of defence is deciding who may write to a zone. Use **Active Directory-integrated** zones with **Secure only** dynamic updates, as lesson 5 explained, so only authenticated domain members can register records, and only the owner of a record can change it. A zone on "Nonsecure and secure" lets any device on the network create or overwrite records, which is the easiest way to hijack a name. Also restrict who has administrative rights over the DNS Server itself, since someone with those rights can change any record.

### Limit zone transfers

A **zone transfer** copies an entire zone to another server. It is meant for your own secondary servers. If the server answers a transfer request from anyone, an attacker can ask for the whole zone and receive a complete list of your servers, their addresses and the services they run, which is a detailed map for planning an attack. On the zone's **Zone Transfers** tab, allow transfers only to servers listed as name servers for the zone, or only to specific servers you name, or turn them off if the zone is not copied anywhere. A zone that is AD-integrated and has no secondary servers needs no transfers at all.

### Do not run an open resolver

A DNS server that accepts recursive questions from anyone on the internet is an **open resolver**. Attackers use open resolvers to amplify denial-of-service attacks: a tiny forged request makes the server send a much larger answer to the victim. A server that answers questions for the internet about your own public names does not need to resolve other people's names, so turn recursion off on it. Servers that do recursion for your staff, the internal ones, should be reachable only from inside, which a firewall enforces. **Response rate limiting** is a Windows DNS feature that caps how often the server sends identical answers to the same source, which blunts amplification abuse on a server that is public. **Cache locking**, on by default, stops cached records being overwritten too early, which makes it harder to poison the cache with forged data, so leave it at its default.

### DNSSEC: signed answers

Ordinary DNS answers are not signed, so a forged answer looks exactly like a real one. **DNSSEC (DNS Security Extensions)** adds digital signatures to a zone's records. A resolver that validates them can check that an answer came from the owner of the zone and was not changed on the way, and it rejects forged ones. Be clear about what DNSSEC does not do. It does not encrypt anything and it does not hide what is asked, because it provides authenticity, not privacy. A signed zone also needs proper key management, and clients that validate need a **trust anchor**, the starting key they use to check signatures. Do not sign a zone without a plan for its keys, because a mistake can make the zone unreachable to validating resolvers.

### Watch and log

Turn on auditing and the DNS logs so that changes to records and unusual query patterns leave a trail. The **DNS Server** event log records errors and some changes, and **debug logging** can capture the queries themselves for a short investigation. Logs are only useful if someone looks at them, so decide who does. A simple rule is to review the DNS Server log when you patch the server and after any change to zones, and to send its errors to the same place as the rest of your server logs. Watch for sudden growth in the number of records, for records created by unfamiliar hosts, and for transfers requested from addresses that are not your own servers, since each can be the first sign of someone probing your DNS.

### Split-brain DNS

Now to a different problem. Harborline owns the public name `harborline.example` for its website. Staff inside the building should reach the website's server through a private address, `10.20.30.50`, while visitors on the internet should reach a public address. The same name must give different answers to different askers. This is **split-brain DNS**, also called split-horizon DNS.

There are two ways to build it. The first, and the most common, is to run **two zones with the same name**: an internal zone on your internal DNS servers, and a separate public zone hosted at your registrar or a public DNS service. Inside the company, clients ask the internal servers and get the internal zone's answers, and outside, the internet asks the public servers and gets the public zone. The second way is **DNS policy**, a feature of Windows Server 2016 and later, which lets one server give different answers depending on the client's subnet or other conditions.

### The pitfalls of split-brain

The two-zone method has a trap. Once an internal zone exists for `harborline.example`, the internal servers answer for the whole name, and they will not go to the public zone for anything missing. A name that exists only in the public zone, such as `mail.harborline.example` or a partner portal, will fail for staff inside the building, even though it works from home. You must copy every name that internal users need into the internal zone, and keep the two in step when the public zone changes.

The second rule protects secrets. Never put private names and addresses in the public zone. The public zone is visible to anyone, so anything in it is information for an attacker. Keep internal server names only in the internal zone.

### In practice

- Make a zone accept only secure dynamic updates:

```powershell
Set-DnsServerPrimaryZone -Name harborline.local -DynamicUpdate Secure
```

- Limit zone transfers to the zone's own name servers, or turn them off:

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

- Check each side gives its own answer. Run this from an internal client and from an outside network:

```powershell
Resolve-DnsName www.harborline.example -Type A
```

### Common mistakes

- Leaving dynamic updates on "Nonsecure and secure", so any host can overwrite records.
- Allowing zone transfers to any server because "it was easier".
- Creating an internal zone with the public name and forgetting to copy the public records into it, so a public site or mail host stops resolving inside the company.
- Believing DNSSEC hides queries or encrypts traffic, or signing a zone without a plan for its keys.
- Putting internal server names and addresses in the public zone.

### Key ideas

- Protect who can change records with AD-integrated zones and secure-only dynamic updates.
- Limit zone transfers so an attacker cannot download a map of your network, and do not run an open resolver.
- DNSSEC proves answers are genuine and unchanged, but it does not encrypt or hide queries.
- Split-brain DNS answers one name differently inside and outside, using an internal zone and a public zone, or DNS policy.
- An internal zone must contain every name internal users need, and the public zone must hold no private names.

### Key terms

- **Secure dynamic update**: a record change that must come from an authenticated domain member.
- **Zone transfer**: copying a whole zone from one DNS server to another.
- **Open resolver**: a DNS server that answers recursive queries from anyone on the internet.
- **DNSSEC**: signatures on DNS records so resolvers can check an answer is genuine.
- **Split-brain DNS**: the same name answered differently for internal and external clients.
