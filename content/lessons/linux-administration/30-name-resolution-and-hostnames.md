# Module 30: Name Resolution and Hostnames

People and applications use names; networks use addresses. When a name stops resolving, everything that depends on it fails, often with an error that does not mention DNS at all: a database "connection refused", a web page that will not load, a login that hangs for thirty seconds. This module teaches you how Linux turns a name into an address, which files and services take part, how to ask DNS questions directly, and how to give a machine its own name correctly. It builds on the network configuration you did in Module 29, where a server got an address, a gateway and DNS servers.

## Lesson 1: How a name becomes an address

Suppose an application on `app01` is configured to connect to a database called `db01`, and the logs say `could not resolve host: db01`. To fix that, you first need a picture of what happens between the program asking for a name and an address coming back. By the end of this lesson you will be able to follow that path and say where a failure is likely to sit.

### Why names exist, and who answers

An address such as `192.168.10.30` is what the network needs, but it is a poor thing to type into a configuration file. Servers get replaced, moved and renumbered, and a name lets the address change in one place instead of hundreds. The system that stores the mapping from names to addresses for the internet and for company networks is the **Domain Name System**, or DNS. DNS is a distributed database: no single server holds every name. Each domain, such as `corp.example.com`, is kept by servers called **authoritative** servers, which hold the real records for that domain and are the final word on it.

Your machine does not usually ask the authoritative server itself. It asks a **recursive resolver**, a DNS server whose job is to find the answer on your behalf. This is typically a server run by your company, your internet provider or a public service. The recursive resolver asks one of the **root servers** which servers handle `.com`, asks those which servers handle `example.com`, and finally asks the authoritative server for `corp.example.com` for the actual record. It then keeps the answer in a cache for the length of time the record allows, called the **TTL**, for time to live, so the next person who asks gets it at once. That is why a changed record can take time to appear everywhere: some resolver is still holding the old answer until its TTL runs out.

### What happens on your machine

Programs do not speak DNS themselves. A program calls a function in the C library, such as `getaddrinfo()`, and says "give me the address for this name". The library then consults a list of sources in the file `/etc/nsswitch.conf`, usually the local file `/etc/hosts` first and DNS second, and uses the first source that has an answer. For DNS, the library acts as a small client called the **stub resolver**: it does not search the internet, it simply forwards the question to the recursive resolver named in its configuration and waits.

Follow the path in the diagram: the application asks the library, the library checks local sources, then the stub resolver sends the question to the recursive resolver, which works down from the roots and returns the answer, and each step may answer from a cache.

{{visual:linux-name-lookup}}

The consequence is important. A name can resolve through `/etc/hosts` and never reach DNS at all, so a tool that talks only to DNS can disagree with the application. When you hear "it works from my laptop but not from the server", the two machines may be using different sources.

### Names, short names and records

A **fully qualified domain name**, or **FQDN**, contains every label up to the root: `db01.corp.example.com`. A **short name** such as `db01` is incomplete, so the resolver may add one or more **search domains**, suffixes configured on the machine, until something matches. That is why `db01` can work on one server, where `corp.example.com` is a search domain, and fail on another where it is not.

DNS stores several types of **record**, and each answers a different question. An `A` record maps a name to an IPv4 address and an `AAAA` record to an IPv6 address. A `CNAME` makes one name an alias for another. `MX` records say which servers receive mail for a domain, `NS` records say which servers are authoritative, and `TXT` records hold free text, often used for verification. A `PTR` record goes the other way, from an address to a name, and is used for **reverse lookup**.

### Reading the failure

Failures have distinct shapes, and telling them apart saves time. **NXDOMAIN** means the server answered and said the name does not exist, so the record is missing or misspelled. **SERVFAIL** means the server could not produce an answer, for example because an authoritative server further up is broken. A timeout means that nobody answered at all, which points to an unreachable or dead DNS server or a firewall in the way. Each leads to a different fix, and "DNS is down" describes only the third.

### In practice

On `app01`, resolve `db01` first the way the application does, then ask DNS directly:

```bash
getent hosts db01
dig +short db01.corp.example.com
```

`getent hosts` goes through the full nsswitch order, including `/etc/hosts`, and so shows what a program would get. `dig +short` talks only to DNS and prints just the answer. If the first command prints nothing and the second prints an address, the problem is local: the search domain is missing, or nsswitch is not using DNS. To watch the whole chain from the root servers down, use:

```bash
dig +trace example.com
```

And find out which servers and search domains this machine uses:

```bash
resolvectl status
cat /etc/resolv.conf
```

### Common mistakes

- Using `nslookup` or `dig` to test an application problem, when the application may be using `/etc/hosts`.
- Assuming "cannot resolve" always means DNS is down. The record may simply not exist.
- Forgetting the search domain, so a short name works on one host and not on another.
- Ignoring caching, so a fix does not show up for the length of the TTL.

### Key ideas

- Applications ask the C library, which follows the order in `/etc/nsswitch.conf`, normally local files then DNS.
- The stub resolver forwards questions to a recursive resolver, which works down from the root to the authoritative servers and caches the result for the TTL.
- A short name depends on a search domain; an FQDN is complete.
- Record types answer different questions: `A`, `AAAA`, `CNAME`, `MX`, `NS`, `PTR` and `TXT`.
- NXDOMAIN, SERVFAIL and a timeout are three different faults.

### Key terms

- **Resolver**: the client side of DNS in the operating system.
- **Recursive resolver**: a server that performs lookups on behalf of clients.
- **Authoritative server**: the server that holds the real records for a zone.
- **TTL**: how long an answer may be cached.
- **FQDN**: a complete name with every label, such as `db01.corp.example.com`.
- **Reverse lookup**: finding the name for an address.

## Lesson 2: /etc/hosts, nsswitch and resolv.conf

Three small text files decide most of what happens when a Linux client looks up a name. They are simple, but they are also where many strange problems hide, because each can quietly override the others. After this lesson you will be able to read all three and say which one is responsible for an answer.

### /etc/hosts: the local table

`/etc/hosts` is a plain table that maps names to addresses on this machine only. Each line begins with an address, followed by a canonical name and any aliases:

```text
127.0.0.1       localhost
192.168.10.30   db01.corp.example.com   db01
```

On a default system it is consulted before DNS, which makes it very powerful. An entry here beats whatever DNS says, so it is useful for a name that DNS does not know yet, or for testing a server before you change a public record. It is also dangerous, because nobody sees it from outside. A forgotten entry for a server that has since moved is a classic cause of "it works from my laptop but not from the server", and of traffic going to a decommissioned machine. If a name resolves to a wrong address and DNS is correct, check this file first.

### nsswitch.conf: who is asked, and in what order

The file `/etc/nsswitch.conf`, the name service switch, lists the sources for each kind of lookup. The line to read is the one starting `hosts:`. A value of `hosts: files dns` means "check `/etc/hosts` first, then DNS". The order is the whole point: reversing it would make DNS win over the local file. Modern distributions often show extra entries, such as `myhostname`, which answers for the machine's own name, or `resolve [!UNAVAIL=return]`, which sends queries to `systemd-resolved` (the next lesson). The text in square brackets is an action: it tells the library what to do after a source answers or fails. You do not usually need to change these lines, but you need to be able to read them.

### resolv.conf: which DNS server

When the order says to ask DNS, the stub resolver reads `/etc/resolv.conf`. It has three kinds of lines. Each `nameserver` line gives the address of a DNS server. `search` gives the domains to try when completing a short name. And `options` sets details, such as `ndots`, the number of dots a name must contain before the resolver tries it as it stands, with a default of 1. A name with fewer dots, such as `db01`, is tried with the search domains first, so a lookup for `db01` queries `db01.corp.example.com` before anything else.

Two limits are worth knowing. The resolver uses at most the first three `nameserver` lines. And it tries them in order, moving to the next only after the first times out, so one dead first server adds a delay to every single lookup, which looks like a slow application, not a DNS fault. Put the most reliable server first. If you cannot tell whether a delay comes from a dead nameserver, time a lookup with `time getent hosts example.com`: a result that takes five seconds or more each time usually means the resolver waited for a timeout before moving to the next server.

### Putting the three files together

It helps to run one lookup through all three by hand. The program asks for `db01`. The library reads `/etc/nsswitch.conf`, sees `files dns`, and opens `/etc/hosts`. If a line matches `db01` or `db01.corp.example.com`, the answer is returned and DNS is never contacted. If nothing matches, the library moves on to DNS, reads `/etc/resolv.conf`, builds the name `db01.corp.example.com` from the search domain, and sends the question to the first nameserver. Only if that server stays silent does it try the second. Knowing this order lets you work backwards from a symptom: an instant wrong answer suggests a hosts entry, a correct answer after a long pause suggests a dead first nameserver, and no answer for a short name suggests a missing search domain.

### The file you should not edit

On most modern systems `/etc/resolv.conf` is **managed**, meaning that a service writes it and your changes will vanish. It may be a symbolic link to a file generated by `systemd-resolved`, or rewritten by NetworkManager every time the network changes. Running `ls -l /etc/resolv.conf` tells you which: an arrow after the name shows a link and where it points. If it is managed, change the setting where the managing service reads it, such as the network configuration, instead of editing the file. This is the commonest reason a fix "stops working after a reboot".

### In practice

The database moved from `192.168.10.30` to a new address, but `app01` still connects to the old one. Check whether a local entry is responsible, and see which source wins:

```bash
grep db01 /etc/hosts
getent hosts db01
grep '^hosts' /etc/nsswitch.conf
```

If the first command shows a stale line, `getent` will print the stale address while `dig +short db01.corp.example.com` prints the new one, which proves the local file is overriding DNS. Remove or correct the line. To add a test entry, which you should take out again afterwards, use:

```bash
echo "192.168.10.30  db01.corp.example.com db01" | sudo tee -a /etc/hosts
getent hosts db01
```

A typical `/etc/resolv.conf` looks like this:

```text
search corp.example.com
nameserver 192.168.10.2
nameserver 192.168.10.3
```

And to see whether the file is managed:

```bash
ls -l /etc/resolv.conf
```

### Common mistakes

- Hand-editing a managed `/etc/resolv.conf` and losing the change at the next reboot or network event.
- Leaving old entries in `/etc/hosts` after a server moved.
- Putting an unreachable server first in the nameserver list.
- Testing with `dig`, which ignores `/etc/hosts`, and concluding the hosts file does not matter.

### Key ideas

- `/etc/hosts` is a local name-to-address table, checked before DNS on a default system, so it can override DNS.
- `/etc/nsswitch.conf` sets the order of sources; `hosts: files dns` means the local file first.
- `/etc/resolv.conf` names the DNS servers and search domains; only the first three servers are used, in order.
- Short names with fewer dots than `ndots` are tried with the search domains first.
- A managed `resolv.conf` is overwritten, so change the managing service's settings instead.

### Key terms

- **/etc/hosts**: the local name to address table.
- **nsswitch.conf**: the file that sets the order of lookup sources.
- **nameserver**: a DNS server address in `resolv.conf`.
- **Search domain**: a suffix tried when completing a short name.
- **Managed file**: a file generated by a service rather than edited by hand.

## Lesson 3: systemd-resolved

The last lesson described a world with one list of DNS servers for the whole machine. Real machines are rarely that simple. A laptop on the company VPN needs the company DNS server for `corp.example.com` and the home router for everything else. Many current distributions solve this with a local service called `systemd-resolved`. This lesson explains what it does, how to inspect it and where its settings come from.

### What the service does

`systemd-resolved` is a DNS service that runs on the machine itself. Applications send their questions to it, it forwards them to the right upstream DNS servers, and it caches the answers so that repeated lookups are instant. Ubuntu and Fedora run it by default. On RHEL, NetworkManager writes `/etc/resolv.conf` by default, and `systemd-resolved` is an optional package you install and enable yourself (`dnf install systemd-resolved`), so check before you assume it is there: `systemctl status systemd-resolved` tells you.

To make applications reach it, the service listens on a local address, `127.0.0.53`, called the **stub listener**, and `/etc/resolv.conf` points at that address. This catches people out. When you see `nameserver 127.0.0.53`, that is not your DNS server. It is the local service, and the real servers are behind it.

### Servers belong to links

The key difference from the older model is that DNS servers are configured **per link**, meaning per network interface. The server that DHCP handed out on `eth0` belongs to `eth0`, and a VPN interface can have its own, with its own domains. When a lookup arrives, the service decides which links to ask according to the name. This is called **split DNS**: names in `corp.example.com` go to the company servers over the VPN, and everything else goes to the ordinary servers.

Because of this, there is no single list of servers to edit. The addresses come from the network configuration itself, whether that is DHCP, NetworkManager or Netplan (Module 29). The file `/etc/systemd/resolved.conf` only sets global defaults, and the usual way to change them is a small file in the `/etc/systemd/resolved.conf.d/` directory, which overrides the main one. After you change a file, restart the service with `sudo systemctl restart systemd-resolved`. Check the result with `resolvectl status` rather than assuming the edit was read, because a mistake in the file is not always obvious from the command that restarted the service.

### Looking at it

The tool for everything is `resolvectl`. `resolvectl status` prints the global settings and then each link with its servers and search domains, which is the first thing to look at when lookups behave oddly. `resolvectl query db01.corp.example.com` resolves a name through the service and reports which link and protocol answered, whether the answer came from the cache and which record it used. That makes it far more informative than `getent` for a problem involving several interfaces.

Which file `/etc/resolv.conf` links to also matters. When it points to `/run/systemd/resolve/stub-resolv.conf`, applications use the stub listener. When it points to `/run/systemd/resolve/resolv.conf`, it lists the real upstream servers directly, and programs that read the file themselves bypass the local cache and the per-link rules. Replacing the link with a hand-written file also bypasses the service, and with it the split DNS behaviour.

### Caches and testing a fix

The cache is the reason a DNS fix can seem not to work. After you correct a record, the service may keep serving the old answer until its TTL expires. `sudo resolvectl flush-caches` clears it at once, so test again straight afterwards. `resolvectl statistics` shows cache hits and misses, which tells you whether the cache is helping at all. Flushing also helps in the other direction: if a name resolves when it should not, perhaps because someone removed a record, an old cached answer may be the reason, and clearing it confirms that. Remember that only the local cache is cleared. The recursive resolver upstream has its own cache and you cannot clear that from here, so a fix can be visible on one machine and not on another until the TTL runs out. When you need to test against fresh data, query the authoritative server directly with `dig`, as the next lesson shows.

A last habit is worth building. When the lookup works for `dig` but not for an application, check whether the application uses the system resolver at all. Some programs, including certain browsers and container runtimes, carry their own DNS settings and ignore both `/etc/hosts` and `systemd-resolved`, and then none of the tools in this module will explain what they do.

### In practice

Check that the service is running and see what it knows. The first line shows whether it is active, the second shows the links, and the third resolves one name and shows where the answer came from:

```bash
systemctl status systemd-resolved
resolvectl status
resolvectl query db01.corp.example.com
```

After a DNS fix, clear the cache before retesting:

```bash
sudo resolvectl flush-caches
```

To set a global default server and search domain, add a drop-in file:

```ini
# /etc/systemd/resolved.conf.d/dns.conf
[Resolve]
DNS=192.168.10.2
Domains=corp.example.com
```

Then restart the service and look again:

```bash
sudo systemctl restart systemd-resolved
resolvectl status
```

### Common mistakes

- Pointing `/etc/resolv.conf` at a static file and bypassing `systemd-resolved`, which breaks split DNS.
- Looking in `resolved.conf` for the servers DHCP supplied. They are per link.
- Reading `127.0.0.53` as the real DNS server. It is only the local stub.
- Not flushing the cache and testing a fix against stale answers.

### Key ideas

- `systemd-resolved` is a local DNS service with a cache; applications reach it at `127.0.0.53` through `/etc/resolv.conf`.
- DNS servers are configured per link, which allows split DNS.
- Server addresses come from the network configuration; global defaults go in `/etc/systemd/resolved.conf` or a drop-in under `resolved.conf.d`.
- `resolvectl status`, `query`, `flush-caches` and `statistics` inspect and reset it.
- RHEL-family systems use NetworkManager by default and may not run it.

### Key terms

- **systemd-resolved**: the systemd service that caches and routes DNS queries.
- **Stub listener**: the local address `127.0.0.53` that applications query.
- **Split DNS**: sending different domains to different servers.
- **resolvectl**: the command-line client for `systemd-resolved`.
- **Drop-in file**: a small override file in a `.d` directory.

## Lesson 4: Querying DNS with dig and host

So far you have used `getent` and `resolvectl`, which show what the machine does. Sometimes you need to ask a different question: what does the DNS server itself say? `dig`, the standard DNS query tool, shows exactly what a server returned, including how it was answered. This lesson teaches you to run it, read the result and use it to decide whether a fault is in a record, a server or your own machine.

### Getting the tool and the basic query

`dig` is part of the `bind-utils` package on Red Hat systems and `dnsutils`, or `bind9-dnsutils` on newer releases, on Debian and Ubuntu. The basic form is `dig <name> [type]`, where the type defaults to `A`. Because it speaks to DNS directly, `dig` ignores `/etc/hosts` and nsswitch. It takes its server from `/etc/resolv.conf`, unless you say otherwise with `@server`. That is exactly what makes it the right tool for separating "DNS has the wrong answer" from "my machine has the wrong idea".

### Reading the output

The default output has several parts. In the header, the **status** shows the outcome: `NOERROR` means the server answered, `NXDOMAIN` means the name does not exist, and `SERVFAIL` means the server could not answer. The **ANSWER SECTION** lists the records returned, each with a TTL, the record type and the value. Towards the end, `Query time` and `SERVER` show how long it took and which server replied, and the second is easy to overlook and often decisive: you may be testing a different server from the one your application uses.

The `flags` line also tells you something. If it includes `aa`, the answer came directly from an authoritative server. A recursive server answering from its cache does not set that flag, and the TTL it shows counts down as the cached answer ages. So if you ask twice, a TTL that drops from 300 to 270 tells you that you are reading a cached copy.

### Asking precise questions

A few options cover almost everything. `dig +short <name>` prints only the answer, which suits scripts and quick checks. `dig @192.168.10.2 db01.corp.example.com` sends the query to a particular server. Asking your usual server and another one and comparing the answers shows whether the fault lies in the server or in the record itself. `dig <name> MX`, `NS` or `TXT` asks for those record types instead of the address. `dig -x 192.168.10.30` performs a reverse lookup and looks for the `PTR` record.

Two more options help with deeper problems. `+trace` makes `dig` follow the delegation from the root servers down, just as a recursive resolver would, which finds a broken delegation or a wrong name server at some level. `+norecurse` asks a server only for what it holds itself and stops it from searching further. Finally, `host` and `nslookup` are simpler tools with shorter output. `host db01` is handy for a quick check when you do not need the detail, and `nslookup` is common on systems where `dig` is not installed. Keep one habit whichever tool you use: write down the exact command and the answer in the ticket, including which server replied, so that a colleague can repeat your test and see the same thing.

### What the numbers in the answer mean

A typical answer line reads `db01.corp.example.com. 300 IN A 192.168.10.30`. From left to right: the name, with a trailing dot that marks it as fully qualified, the TTL in seconds, the class `IN` for the internet, the record type and the value. The TTL here is 300, so a resolver may keep this answer for five minutes. When you plan to move a server to a new address, lower the TTL a day ahead so that the change spreads quickly, then raise it again afterwards. A `CNAME` answer shows two lines: the alias pointing at its target, followed by the target's own `A` record.

### Using dig to decide where the fault is

Putting it together gives a short method. First reproduce the problem the way the application sees it, with `getent hosts`. Then run `dig` against the server the machine uses. If `dig` returns the right address but `getent` does not, the fault is local: a hosts entry, nsswitch or a search domain. If `dig` returns `NXDOMAIN`, ask another server or the authoritative one with `@`. If they disagree, the first server holds stale data or a bad forward. If all of them say `NXDOMAIN`, the record really is missing, and the fix is in DNS, not on the client.

### In practice

Get a clean answer first, then the full output with its header and flags:

```bash
dig +short db01.corp.example.com
dig db01.corp.example.com
```

If the first command prints nothing, read the `status` and `ANSWER` lines in the second. An empty answer with `NOERROR` means the name exists but has no `A` record. Compare two servers:

```bash
dig @192.168.10.2 db01.corp.example.com +short
dig @1.1.1.1 example.com +short
```

Do a reverse lookup, and ask for the mail servers of a domain:

```bash
dig -x 192.168.10.30 +short
dig example.com MX +short
```

### Common mistakes

- Treating an empty `+short` result as proof that the server is down. It can mean NOERROR with no record of that type.
- Not noticing the `SERVER` line, and testing a different server from the one the application uses.
- Looking up the wrong record type, such as `A` for a name that only has `AAAA`.
- Reading a cached answer as the current record during a change.

### Key ideas

- `dig` queries DNS directly and ignores `/etc/hosts` and nsswitch.
- Read the `status`, the `ANSWER SECTION`, the `SERVER` and the `aa` flag.
- `+short`, `@server`, `-x`, record types, `+trace` and `+norecurse` answer most questions.
- Compare `getent` with `dig` to separate local faults from DNS faults, and compare servers to separate server faults from record faults.
- `host` and `nslookup` are simpler alternatives.

### Key terms

- **dig**: a flexible DNS query tool.
- **NXDOMAIN**: a response meaning the name does not exist.
- **SERVFAIL**: a response meaning the server failed to answer.
- **Reverse lookup**: finding the name for an address using `PTR` records.
- **ANSWER SECTION**: the part of the output that holds the returned records.

## Lesson 5: Setting the hostname and FQDN

Every machine also has a name of its own, and many other things depend on it being right: log lines, monitoring, certificates, mail and the prompt you type into. A wrong or unresolvable hostname produces odd faults, such as a slow `sudo`, mail rejected by other servers or a service that refuses to start. After this lesson you will be able to see, set and verify a hostname, and know what else to change after a rename.

### The three names

Linux keeps up to three hostnames at once, and they can differ. The **static** hostname is the one saved in `/etc/hostname`, and it is applied at every boot. The **transient** hostname is the one the kernel is using right now, and it can be changed on the fly, for example by a DHCP server that supplies a name. The **pretty** hostname is a free-form label for people, which may contain spaces and capitals. In normal use you care about the static one, and `hostnamectl`, with no arguments, shows all three and the machine's other basic details.

### Setting the name

Use `hostnamectl set-hostname`. It writes `/etc/hostname` and applies the new name immediately, with no reboot. The older method of editing `/etc/hostname` by hand works at the next boot but does not change the running system, which is why people end up with a file that says one thing and a prompt that says another. Choose between a short name, `app01`, and the FQDN, `app01.corp.example.com`. Many sites keep the short name in `/etc/hostname` and let `/etc/hosts` and DNS supply the domain. The important thing is to choose one convention and use it on every server.

A hostname is made of **labels** separated by dots. A label may contain letters, digits and hyphens, may not start or end with a hyphen, and cannot be longer than 63 characters. DNS limits the whole name to 253 characters, but Linux limits the hostname it stores to 64, so `hostnamectl` refuses a longer name. Avoid underscores and capital letters. Some software rejects them, and DNS names are not case sensitive anyway.

### Making the machine resolve its own name

A hostname is only useful if it resolves. `hostname -f` prints the FQDN, and it finds it by looking the machine's name up the same way a program would, through the order in `/etc/nsswitch.conf`, usually `/etc/hosts` and then DNS. If it fails, or prints only the short name, then the machine cannot resolve its own name, and services that start by looking themselves up will complain or hang. The simplest repair is a line in `/etc/hosts` that maps the machine's address to its FQDN and short name. On Debian and Ubuntu you will often see `127.0.1.1 app01.corp.example.com app01`, an old convention that works. A server with a fixed address should map its name to that real address instead, so that other software sees a consistent answer.

On cloud images, a tool called **cloud-init** configures the machine at boot, and by default it may set the hostname again, undoing a manual change. Setting `preserve_hostname: true` in `/etc/cloud/cloud.cfg` tells it to leave the name alone.

### Why the name matters to other software

The hostname is more than a label. Mail servers announce it when they connect, and other servers may refuse messages from a host whose name does not match its address. Certificates are issued for names, so a web service that suddenly appears as `app01` instead of `web.corp.example.com` fails validation. Logs record the hostname, so a wrong or duplicated name makes it impossible to tell which server produced a line, and two machines with the same name are very hard to untangle in monitoring. Cluster software and database replication often store the node name and break when it changes underneath them. This is why a hostname should be chosen deliberately, once, and not changed casually on a running service. If you build servers from a template, set the hostname as a step of the build, not by hand afterwards.

### What else changes when a name changes

Renaming a server on the machine is the easy half. Everything outside still knows the old name: the DNS records, the monitoring system, certificates issued for the old name, backup jobs, and any configuration file that mentions the old name. Check each of them, and keep the old name working as an alias for a while if other systems depend on it, so the change does not break them. Write the old and new names in the change record, and search your own configuration files, for example with `grep -r oldname /etc`, for leftovers before you close the ticket.

### In practice

View the current names, then set a new one and confirm it:

```bash
hostnamectl
sudo hostnamectl set-hostname app01.corp.example.com
hostname
hostname -f
```

`hostname` prints the name as set, and `hostname -f` prints the FQDN as resolved. If the second one fails, make the machine resolve itself by adding its own line to `/etc/hosts`, and check that it worked:

```bash
echo "192.168.10.20  app01.corp.example.com app01" | sudo tee -a /etc/hosts
getent hosts app01
```

Finally, confirm that the saved value is correct, which is what the machine will use after a reboot:

```bash
cat /etc/hostname
```

### Common mistakes

- Editing `/etc/hostname` and forgetting to apply it. Use `hostnamectl`.
- Leaving the old name in `/etc/hosts`, so `hostname -f` reports the wrong or no name.
- Using underscores or uppercase letters in a name.
- Renaming a server without updating DNS, monitoring or certificates.

### Key ideas

- The static hostname is in `/etc/hostname`; the transient one is what the kernel uses now; the pretty one is a label.
- `hostnamectl set-hostname` saves and applies a name without a reboot.
- Use letters, digits and hyphens, with at most 63 characters per label; DNS allows 253 in total but Linux stores at most 64.
- `hostname -f` shows whether the machine can resolve its own FQDN; fix it with a line in `/etc/hosts` or a DNS record.
- cloud-init can reset the name; renames also mean updating DNS, monitoring and certificates.

### Key terms

- **Static hostname**: the name saved in `/etc/hostname`.
- **Transient hostname**: the name the kernel is currently using.
- **hostnamectl**: the tool that shows and sets the system hostname.
- **FQDN**: the fully qualified domain name of a host.
- **cloud-init**: the tool that configures cloud images at first boot.
